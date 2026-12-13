import {createHmac,randomBytes} from 'node:crypto';
import path from 'node:path';
import {test,expect} from '@playwright/test';

const origin='http://127.0.0.1:'+(process.env.SHASPER_TEST_PORT??'3200');
const password='local-demo-test-password';

function ticket(expiresAt:number){
 const payload=`${expiresAt}.${randomBytes(16).toString('hex')}`;
 const signature=createHmac('sha256',process.env.SHASPER_SECRET!).update(`owner-launch:${origin}:${payload}:${password}`).digest('base64url');
 return `${payload}.${signature}`;
}

test('the Windows local owner link signs in once and rejects an expired link',async({page,request})=>{
 const handoff=ticket(Date.now()+180000);
 await page.goto('/admin/login#launch='+handoff);
 await expect(page.getByRole('heading',{name:'Dashboard',exact:true})).toBeVisible();
 expect(new URL(page.url()).hash).toBe('');
 const cookie=(await page.context().cookies()).find(entry=>entry.name.startsWith('shasper_admin_'));
 expect(cookie?.httpOnly).toBe(true);
 for(const value of [handoff,ticket(Date.now()-1000)]){
  const replay=await request.post('/api/store/local-owner',{headers:{Origin:origin},data:{ticket:value}});
  expect(replay.status()).toBe(401);
 }
});

test('owner publishes banner photography and words and moderates customer comments',async({page,browser})=>{
 await page.goto('/admin/login#launch='+ticket(Date.now()+180000));
 await expect(page.getByRole('heading',{name:'Dashboard',exact:true})).toBeVisible();
 const shopper=await browser.newPage();
 try{
  await shopper.goto('/');
  await page.getByRole('link',{name:'Edit homepage',exact:true}).click();
  await page.getByLabel('Announcement text').fill('QA announcement for the new collection');
  await page.getByLabel('Banner 1 headline first line').fill('Discover');
  await page.getByLabel('Banner 1 description').fill('Explore the new collection from SHASPER.');
  await page.getByLabel('Upload banner 1 image').setInputFiles(path.resolve('public/collection-1.webp'));
  await expect(page.getByAltText('Banner 1 preview')).toHaveAttribute('src',/^\/api\/media\//);
  await page.getByText('Homepage headings and descriptions',{exact:true}).click();
  await page.getByLabel('Support heading').fill('Need help with an order?');
  await page.getByRole('button',{name:'Publish homepage'}).click();
  await expect(page.getByRole('status')).toHaveText('Homepage published.');
  await shopper.reload();
  await expect(shopper.getByText('QA announcement for the new collection')).toBeVisible();
  await expect(shopper.getByRole('heading',{name:/Discover Your World/})).toBeVisible();
  await expect(shopper.getByRole('heading',{name:'Need help with an order?'})).toBeVisible();
  await expect(shopper.locator('.hero-scene img')).toHaveAttribute('src',/^\/api\/media\//);
  const denied=await shopper.request.post('/api/admin/storefront',{headers:{Origin:origin},data:{}});
  expect(denied.status()).toBe(401);
  const body='Can I reserve a controller this week?';
  await shopper.getByText('Leave a comment',{exact:true}).click();
  await shopper.getByLabel('Display name').fill('Demo Shopper');
  await shopper.getByLabel('Comment',{exact:true}).fill(body);
  await shopper.getByRole('button',{name:'Submit comment'}).click();
  await expect(shopper.getByText('Your comment was sent for review.')).toBeVisible();
  await shopper.reload();
  await expect(shopper.getByText(body,{exact:true})).toHaveCount(0);
  await page.getByRole('link',{name:'Comments',exact:true}).click();
  await expect(page.getByText(body,{exact:true})).toBeVisible();
  await page.getByLabel('Visibility').selectOption('published');
  await page.getByLabel('Public reply from SHASPER').fill('Use the catalog to see the latest availability.');
  await page.getByRole('button',{name:'Save comment decision'}).click();
  await page.getByRole('link',{name:'Published',exact:true}).click();
  await expect(page.getByText(body,{exact:true})).toBeVisible();
  await shopper.reload();
  await expect(shopper.getByText(body,{exact:true})).toBeVisible();
  await expect(shopper.getByText('Use the catalog to see the latest availability.',{exact:true})).toBeVisible();
  await page.getByLabel('Visibility').selectOption('hidden');
  await page.getByRole('button',{name:'Save comment decision'}).click();
  await page.getByRole('link',{name:'Hidden',exact:true}).click();
  await expect(page.getByText(body,{exact:true})).toBeVisible();
  await shopper.reload();
  await expect(shopper.getByText(body,{exact:true})).toHaveCount(0);
 }finally{await shopper.close();}
});
