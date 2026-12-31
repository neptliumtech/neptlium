import {test,expect} from '@playwright/test';
for(const [route,heading] of [['portfolio','Digital asset Portfolio'],['payments','Payment estimate'],['treasury','Business Treasury'],['personal','Digital asset Portfolio'],['business','Business Treasury']]){
 test(route+' opens its relevant synthetic demonstration',async({page})=>{
 await page.goto('/'+route);
 const section=page.getByRole('region',{name:'Interactive product demonstration'});
 await expect(section.getByRole('heading',{name:heading,exact:true})).toBeVisible();
 await expect(section.getByText('Illustrative experience',{exact:false})).toBeVisible();
 });
}

for(const route of ['personal','business']){
 test(route+' local journey links resolve to visible destinations',async({page})=>{
  await page.goto('/'+route);
  const nav=page.getByRole('navigation',{name:'On this page'});
  await expect(nav.getByRole('link')).toHaveCount(5);
  for(const link of await nav.getByRole('link').all()){
   const href=await link.getAttribute('href');
   expect(href).toMatch(/^#[a-z-]+$/);
   await expect(page.locator(href!)).toHaveCount(1);
  }
  await nav.getByRole('link',{name:'Interactive example'}).click();
  await expect(page).toHaveURL(/#product-example$/);
  await expect(page.getByRole('region',{name:'Interactive product demonstration'})).toBeVisible();
 });
}
