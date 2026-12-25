import { test, expect } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { mkdir } from 'node:fs/promises';
test('editorial architecture controls, navigation, methodology and empty state', async ({page}) => {
  await page.goto('/');
  await expect(page.getByRole('heading',{name:'Better questions. Reproducible experiments.'})).toBeVisible();
  await page.getByRole('button',{name:'02 Leakage-safe processing'}).click();
  await expect(page.getByText('Training-only mean imputation, standardization, supervised feature ranking')).toBeVisible();
  await page.getByRole('link',{name:'Read the methodology'}).click();
  await expect(page.getByRole('heading',{name:'Evaluation protocol'})).toBeVisible();
  await page.getByRole('link',{name:'Comparative analysis',exact:true}).click();
  await expect(page.getByRole('heading',{name:'No experiment selected'})).toBeVisible();
});
test('responsive mobile navigation and no page-level horizontal overflow', async ({page}) => {
  await page.setViewportSize({width:390,height:844});
  await page.goto('/');
  await page.getByRole('button',{name:'Toggle navigation'}).click();
  await page.getByRole('link',{name:'Experiment workbench',exact:true}).click();
  await expect(page.getByRole('heading',{name:'One dataset. Three pathways.'})).toBeVisible();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.setViewportSize({width:768,height:1024});
  await page.goto('/quantum');
  expect(await page.evaluate(()=>document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});
test('circuit simulation, editable gates and actual depolarization sweep', async ({page}) => {
  const errors:string[]=[];page.on('pageerror',error=>errors.push(error.message));
  await page.goto('/quantum');
  const simulation=page.waitForResponse(r=>r.url().endsWith('/quantum/simulate')&&r.request().method()==='POST');
  await page.getByRole('button',{name:'Simulate circuit',exact:true}).click();
  const result=await(await simulation).json();
  expect(result.norm).toBeCloseTo(1);
  expect(result.probabilities[0]).toBeCloseTo(.5);expect(result.probabilities[3]).toBeCloseTo(.5);
  await expect(page.getByRole('heading',{name:'Pauli-Z expectations'})).toBeVisible();
  const sweep=page.waitForResponse(r=>r.url().endsWith('/quantum/noise')&&r.request().method()==='POST');
  await page.getByRole('button',{name:'Run noise sweep'}).click();
  const noise=await(await sweep).json();
  expect(noise.results).toHaveLength(7);
  expect(noise.results.at(-1).probabilities.every((v:number)=>v===1/16)).toBe(true);
  if(process.env.CAPTURE_DOCS==='1'){
    await mkdir('docs/screenshots',{recursive:true});
    await page.setViewportSize({width:1440,height:1000});await page.evaluate(()=>window.scrollTo(0,0));
    await page.screenshot({path:'docs/screenshots/quantum.png'});
  }
  await page.getByRole('button',{name:'Append gate'}).click();
  await page.getByText('Gate sequence & parameter editing').click();
  await page.getByRole('spinbutton',{name:'Gate 3 angle'}).fill('0.7');
  await page.getByRole('button',{name:'Delete gate 3'}).click();
  expect(errors).toEqual([]);
});
test('workbench surfaces real backend validation errors', async ({page}) => {
  await page.goto('/workbench');
  await page.getByRole('spinbutton',{name:'Sample budget (40–300)'}).fill('1');
  await page.getByRole('button',{name:'Run comparative experiment'}).click();
  await expect(page.getByRole('alert')).toContainText('samples');
  await expect(page.getByRole('button',{name:'Run comparative experiment'})).toBeEnabled();
});
test('real WDBC: seven-model training, trained journey, sample explanation, exports and rerun configuration', async ({page}) => {
  const errors:string[]=[];page.on('pageerror',error=>errors.push(error.message));
  await page.goto('/datasets');
  await expect(page.getByRole('heading',{name:'Dataset provenance'})).toBeVisible({timeout:60000});
  await expect(page.getByText('569',{exact:true})).toBeVisible();
  await page.getByRole('link',{name:'Experiment workbench',exact:true}).click();
  await page.getByRole('spinbutton',{name:'Sample budget (40–300)'}).fill('80');
  await page.getByRole('spinbutton',{name:'Training epochs',exact:true}).fill('2');
  await page.getByRole('spinbutton',{name:'Random seed',exact:true}).fill('123');
  for(const text of ['RBF support vector machine','Random forest','Gradient boosted trees','Variational quantum classifier'])await page.getByRole('checkbox',{name:new RegExp(text)}).check();
  await page.getByRole('button',{name:'Run comparative experiment'}).click();
  await expect(page.getByText('Experiment complete',{exact:true})).toBeVisible({timeout:60000});
  await page.getByRole('link',{name:'Inspect measured results'}).click();
  await expect(page.getByRole('heading',{name:'Performance inspector'})).toBeVisible();
  await expect(page.locator('table').first().locator('tbody tr')).toHaveCount(7);
  if(process.env.CAPTURE_DOCS==='1'){
    await mkdir('docs/screenshots',{recursive:true});
    await page.setViewportSize({width:1440,height:1000});await page.evaluate(()=>window.scrollTo(0,0));
    await page.screenshot({path:'docs/screenshots/analysis.png'});
  }
  await expect(page.getByRole('heading',{name:'Fixed-model noise robustness'})).toBeVisible();
  await page.getByRole('combobox',{name:'Journey model'}).selectOption('hybrid');
  await page.getByRole('button',{name:'Quantum encoding',exact:true}).click();
  await expect(page.getByRole('region',{name:'Feature journey'}).locator('.numeric-view').first()).toContainText('Trained tanh neural encoder');
  await page.getByRole('button',{name:'Classical output layer',exact:true}).click();
  await expect(page.getByRole('region',{name:'Feature journey'}).locator('.numeric-view').first()).toContainText('classicalSkipFeatures');
  await page.getByRole('link',{name:'Research demonstration',exact:true}).click();
  await page.getByRole('button',{name:'Inspect sample',exact:true}).click();
  await expect(page.locator('table').first().locator('tbody tr')).toHaveCount(7);
  await expect(page.getByRole('heading',{name:'Feature replacement effects'})).toBeVisible();
  await expect(page.getByRole('heading',{name:'Exact linear SHAP · logistic log-odds'})).toBeVisible();
  await page.getByRole('link',{name:'Research reports',exact:true}).click();
  const downloaded=page.waitForEvent('download');
  await page.getByRole('button',{name:'CSV',exact:true}).click();
  const download=await downloaded;
  const contents=await readFile((await download.path())!,'utf8');
  expect(contents).toContain('accuracy');expect(contents).toContain('boosting');expect(contents.split('\r\n')).toHaveLength(8);
  await page.getByRole('link',{name:'Experiment history',exact:true}).click();
  await page.getByRole('link',{name:'Re-run',exact:true}).first().click();
  await expect(page.getByRole('spinbutton',{name:'Random seed'})).toHaveValue('123');
  await expect(page.getByRole('spinbutton',{name:'Sample budget (40–300)'})).toHaveValue('80');
  expect(errors).toEqual([]);
});
