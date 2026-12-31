import {test,expect} from '@playwright/test';
test('financial objectives lead to distinct public product journeys',async({page})=>{
 await page.goto('/');
 const section=page.getByRole('region',{name:'Start with what you want to achieve.'});
 await expect(section.getByRole('link',{name:'Explore Portfolio'})).toHaveAttribute('href','/portfolio');
 for(const [button,link,href] of [['Move money','Explore Payments','/payments'],['Research investments','Explore Investments','/investments'],['Operate a business','Explore Business','/business']]){
  await section.getByRole('button',{name:button,exact:true}).click();
  await expect(section.getByRole('link',{name:link})).toHaveAttribute('href',href);
  await expect(section.getByRole('button',{name:button,exact:true})).toHaveAttribute('aria-pressed','true');
 }
});
