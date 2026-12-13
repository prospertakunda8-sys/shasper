import {test,expect,type Page} from '@playwright/test';
import {mkdir} from 'node:fs/promises';
import path from 'node:path';
import AxeBuilder from '@axe-core/playwright';
const port=process.env.SHASPER_TEST_PORT??'3200';
const origin='http://127.0.0.1:'+port;
const password='local-demo-test-password';
async function shot(page:Page,name:string){
 await mkdir('screenshots-v3',{recursive:true});
 await page.evaluate(async()=>{const images=Array.from(document.images);for(const im of images)im.loading='eager';await Promise.all(images.map(im=>im.decode().catch(()=>undefined)));});
 await page.screenshot({path:path.resolve('screenshots-v3',name+'.png'),fullPage:true,animations:'disabled',caret:'initial'});
}
async function login(page:Page){
 await page.goto('/admin/login');
 await page.getByLabel('Password',{exact:true}).fill(password);
 await page.getByRole('button',{name:'Sign in',exact:true}).click();
 await expect(page.getByRole('heading',{name:'Dashboard',exact:true})).toBeVisible();
}

test('owner sign-in works on localhost, rejects wrong credentials and logs out',async({page})=>{
 await page.goto('http://localhost:'+port+'/admin/login');
 await shot(page,'17-admin-login');
 await page.getByRole('button',{name:'Show password'}).click();
 await expect(page.getByLabel('Password',{exact:true})).toHaveAttribute('type','text');
 await page.getByRole('button',{name:'Hide password'}).click();
 await page.getByLabel('Password',{exact:true}).fill('wrong-example-password');
 await page.getByRole('button',{name:'Sign in',exact:true}).click();
 await expect(page.locator('.feedback.error')).toContainText('Invalid local administrator credentials');
 await page.getByLabel('Password',{exact:true}).fill(password);
 await page.getByRole('button',{name:'Sign in',exact:true}).click();
 await expect(page.getByRole('heading',{name:'Dashboard',exact:true})).toBeVisible();
 const signedOut=page.waitForResponse(response=>response.url().endsWith('/api/store/logout')&&response.ok());
 await page.getByRole('button',{name:'Sign out'}).click();
 await signedOut;
 await page.goto('http://localhost:'+port+'/admin/payments');
 await expect(page.getByRole('heading',{name:'Owner sign-in'})).toBeVisible();
 expect((await page.request.get('/api/admin/newsletter.csv')).status()).toBe(401);
});

test('owner configures USD receiving details without enabling real payments',async({page})=>{
 await login(page);
 await page.getByRole('link',{name:'Payment settings'}).click();
 await page.getByLabel('Registered account name').fill('QA Sample Recipient');
 await page.getByLabel('Authorized receiving number').fill('+263770000000');
 await page.getByRole('button',{name:'Save payment settings'}).click();
 await expect(page.getByRole('status')).toContainText('Recipient updated');
 await page.reload();
 await expect(page.getByLabel('Registered account name')).toHaveValue('QA Sample Recipient');
 await expect(page.getByText('Demo mode. No real funds should be sent.')).toBeVisible();
 await expect(page.getByRole('checkbox',{name:/open customer reservations/i})).not.toBeChecked();
 await shot(page,'18-payment-settings');
});

test('newsletter double opt-in, duplicate prevention, test and campaign previews, and unsubscribe',async({page,browser})=>{
 const address='qa-newsletter@example.invalid';
 await login(page);
 const subscriber=await browser.newPage({viewport:{width:1440,height:1000}});
 await subscriber.goto('/#newsletter-title');
 await subscriber.getByLabel('Your email address').fill(address);
 await expect(subscriber.getByRole('checkbox',{name:/marketing emails/i})).not.toBeChecked();
 await subscriber.getByRole('checkbox',{name:/marketing emails/i}).check();
 await shot(subscriber,'19-newsletter-signup');
 await subscriber.getByRole('button',{name:'Subscribe',exact:true}).click();
 await expect(subscriber.getByText(/local admin email preview/)).toBeVisible();
 await subscriber.getByRole('button',{name:'Subscribe',exact:true}).click();
 const invalid=await subscriber.request.post('/api/newsletter/subscribe',{headers:{Origin:origin},data:{email:'invalid',consent:true}});
 expect(invalid.status()).toBe(400);
 const noConsent=await subscriber.request.post('/api/newsletter/subscribe',{headers:{Origin:origin},data:{email:address,consent:false}});
 expect(noConsent.status()).toBe(400);
 await page.goto('/admin/newsletter');
 const confirmationRow=page.getByRole('row').filter({hasText:'Confirm your SHASPER subscription'});
 await expect(confirmationRow).toHaveCount(1);
 const confirmPreview=await confirmationRow.getByRole('link',{name:'Open email'}).getAttribute('href');
 expect((await subscriber.request.get(confirmPreview!)).status()).toBe(404);
 const preview=await page.context().newPage();
 await preview.goto(confirmPreview!);
 await expect(preview.getByRole('heading',{name:'Confirm your SHASPER subscription'})).toBeVisible();
 await shot(preview,'20-confirmation-email');
 const confirmation=await preview.getByRole('link',{name:'Confirm my subscription'}).getAttribute('href');
 await subscriber.goto(confirmation!);
 await expect(subscriber.getByRole('heading',{name:'Confirm your subscription'})).toBeVisible();
 await page.reload();
 await expect(page.getByRole('row').filter({hasText:address}).first()).toContainText('pending');
 await subscriber.getByRole('button',{name:'Confirm my subscription'}).click();
 await expect(subscriber.getByRole('heading',{name:'You’re part of SHASPER.'})).toBeVisible();
 await page.reload();
 const welcome=await page.getByRole('row').filter({hasText:'Welcome to SHASPER'}).getByRole('link',{name:'Open email'}).getAttribute('href');
 await preview.goto(welcome!);
 await expect(preview.getByRole('heading',{name:'You’re officially part of SHASPER!'})).toBeVisible();
 await shot(preview,'21-welcome-email');
 const unsub=await preview.getByRole('link',{name:'Unsubscribe',exact:true}).getAttribute('href');
 const replay=await subscriber.request.post('/api/newsletter/confirm',{headers:{Origin:origin},data:{token:new URL(confirmation!).searchParams.get('token')},maxRetries:1});
 expect(replay.status()).toBe(400);
 await page.getByLabel('Email subject').fill('QA SHASPER campaign');
 await page.getByLabel('Campaign message').fill('A demonstration for confirmed shoppers.');
 await page.getByRole('button',{name:'Create draft'}).click();
 await page.getByText('QA SHASPER campaign · draft',{exact:true}).click();
 await page.getByLabel('Test email address').fill('qa-owner@example.invalid');
 await page.getByRole('button',{name:'Request test email'}).click();
 await expect(page.getByText('Test saved to the local email preview.')).toBeVisible();
 await page.getByRole('checkbox',{name:/approve this message/}).check();
 await page.getByRole('button',{name:'Approve campaign'}).click();
 await expect(page.getByText('QA SHASPER campaign · queued',{exact:true})).toBeVisible();
 await shot(page,'22-newsletter-admin');
 await subscriber.goto(unsub!);
 await subscriber.getByRole('button',{name:'Unsubscribe',exact:true}).click();
 await expect(subscriber.getByRole('heading',{name:'You’re unsubscribed.'})).toBeVisible();
 await page.reload();
 await expect(page.getByRole('row').filter({hasText:address}).first()).toContainText('unsubscribed');
 const draft=await page.request.post('/api/admin/newsletter-draft',{headers:{Origin:origin},data:{subject:'QA no recipients',body:'This second draft should stay unsent.'}});
 const send=await page.request.post('/api/admin/newsletter-send',{headers:{Origin:origin},data:{id:(await draft.json()).id,approved:true}});
 expect(send.status()).toBe(400);
 await subscriber.close();await preview.close();
});

test('carousel controls work and business pages render',async({page})=>{
 await page.goto('/');
 await page.getByRole('button',{name:'Pause collections'}).click();
 await page.getByRole('button',{name:'Next collection'}).click();
 await expect(page.getByRole('heading',{name:'Level up your setup.'})).toBeVisible();
 await page.getByRole('link',{name:'Shop gaming',exact:true}).click();
 await expect(page).toHaveURL(/group=gaming/);
 await page.goto('/about');await expect(page.getByRole('heading',{name:'About SHASPER'})).toBeVisible();await shot(page,'23-about');
 await page.goto('/privacy');await expect(page.getByRole('heading',{name:'Privacy policy'})).toBeVisible();await shot(page,'24-privacy');
});

test('mobile storefront loads on a throttled connection and its core pages pass automated accessibility checks',async({page})=>{
 await page.setViewportSize({width:390,height:844});
 await page.emulateMedia({reducedMotion:'reduce'});
 const cdp=await page.context().newCDPSession(page);
 await cdp.send('Network.enable');
 await cdp.send('Network.emulateNetworkConditions',{offline:false,latency:150,downloadThroughput:200000,uploadThroughput:90000});
 const started=Date.now();
 await page.goto('/',{waitUntil:'domcontentloaded'});
 await expect(page.getByRole('heading',{name:'Upgrade Your World.',level:1})).toBeVisible({timeout:15000});
 const elapsed=Date.now()-started;
 expect(elapsed).toBeLessThan(15000);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
 console.log('Throttled 390px homepage heading: '+elapsed+' ms');
 await cdp.detach();
 for(const route of ['/','/admin/login','/privacy']){
  await page.goto(route);
  const results=await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa']).analyze();
  expect(results.violations.map(v=>({id:v.id,elements:v.nodes.map(n=>n.target)})),route).toEqual([]);
 }
});
