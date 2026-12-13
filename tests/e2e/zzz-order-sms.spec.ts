import {test,expect} from '@playwright/test';

test('choose SMS with no email, preview the order message and stop later texts',async({page,browser})=>{
 await page.goto('/admin/login');
 await page.getByLabel('Password',{exact:true}).fill('local-demo-test-password');
 await page.getByRole('button',{name:'Sign in',exact:true}).click();
 await expect(page.getByRole('heading',{name:'Dashboard',exact:true})).toBeVisible();
 const shopper=await browser.newPage();
 try{
  await shopper.goto('/how-it-works');
  await expect(shopper.getByRole('heading',{name:'How to order from SHASPER'})).toBeVisible();
  await expect(shopper.getByRole('heading',{name:'Wait for payment review'})).toBeVisible();
  await shopper.goto('/product/apex-wireless-controller');
  await shopper.getByRole('button',{name:'Add to cart',exact:true}).click();
  await shopper.getByRole('link',{name:'Continue to checkout'}).click();
  await shopper.getByLabel('Full name').fill('Demo SMS customer');
  await shopper.getByLabel('Mobile phone').fill('0770000010');
  await shopper.getByLabel('City',{exact:true}).fill('Harare');
  await shopper.getByLabel('Suburb').fill('Belvedere');
  await shopper.getByLabel('Street and delivery address').fill('Test delivery address');
  await shopper.getByRole('radio',{name:'Text message (SMS) updates'}).check();
  await expect(shopper.getByLabel('Order email address')).toHaveCount(0);
  await shopper.getByRole('checkbox').check();
  await shopper.getByRole('button',{name:'Create reservation'}).click();
  await expect(shopper.getByRole('heading',{name:'Pay your EcoCash deposit'})).toBeVisible();
  const token=shopper.url().split('/').pop();
  await page.goto('/admin/notifications');
  const textLog=page.locator('tr').filter({hasText:'0010'});
  await expect(textLog).toContainText('preview');
  await textLog.getByText('Preview text').click();
  await expect(textLog.getByText(new RegExp('/track/'+token+'$'))).toBeVisible();
  await shopper.getByRole('link',{name:'View order tracking'}).click();
  await shopper.getByRole('button',{name:'Stop text updates for this order'}).click();
  await expect(shopper.getByText('Text updates are off for this order. You can still track it here.')).toBeVisible();
  await shopper.goto('/pay/'+token);
  await shopper.getByLabel('EcoCash transaction reference').fill('QASMS123456');
  await shopper.getByRole('button',{name:'Submit payment reference'}).click();
  await expect(shopper.getByText(/keep your EcoCash receipt/)).toBeVisible();
  await page.goto('/admin/orders');
  await page.locator('tr').filter({hasText:'Demo SMS customer'}).getByRole('link',{name:/SHP-/}).click();
  await page.getByLabel('Amount received (USD)').fill('10.00');
  await page.getByLabel(/I verified this demonstration claim/).check();
  await page.getByRole('button',{name:'Save payment decision'}).click();
  await expect(page.getByText('Deposit confirmed',{exact:true}).first()).toBeVisible();
  await page.goto('/admin/notifications');
  await expect(textLog).toHaveCount(1);
 }finally{await shopper.close();}
});
