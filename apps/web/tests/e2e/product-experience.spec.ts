import {test,expect} from '@playwright/test';
for(const [route,heading] of [['portfolio','Digital asset Portfolio'],['payments','Payment estimate'],['treasury','Business Treasury'],['personal','Digital asset Portfolio'],['business','Business Treasury']]){
 test(route+' opens its relevant synthetic demonstration',async({page})=>{
 await page.goto('/'+route);
 const section=page.getByRole('region',{name:'Interactive product demonstration'});
 await expect(section.getByRole('heading',{name:heading,exact:true})).toBeVisible();
 await expect(section.getByText('Illustrative experience',{exact:false})).toBeVisible();
 });
}
