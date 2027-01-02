import { test, expect } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import process from 'node:process'

test.beforeEach(async ({ page }) => {
  await page.route('**/*', route => ['http://127.0.0.1:5173','http://127.0.0.1:5059'].includes(
    new URL(route.request().url()).origin) ? route.continue() : route.abort())
  await page.goto('/login')
  await page.locator('input').first().fill('test')
  await page.locator('input[type=password]').fill(process.env.SPN_QA_PASSWORD)
  await page.locator('button[type=submit]').click()
  await page.waitForURL('**/dashboard',{timeout:7000})
})

test('form loads the right customer, recalculates GST and switches financial year', async ({page}) => {
  await page.goto('/billing/new')
  const customer = page.locator('select').first()
  await customer.selectOption({label:'V3 QA Dummy Customer'})
  await expect(page.getByText(/QA Sample Street/)).toBeVisible()
  await customer.selectOption('')
  await expect(page.getByText(/QA Sample Street/)).toHaveCount(0)
  await customer.selectOption({label:'V3 QA Dummy Customer'})
  const date = page.locator('input[type=date]')
  await date.fill('2026-03-31')
  await expect(page.locator('input[readonly]').first()).toHaveValue(/^25-26\//)
  await date.fill('2026-04-01')
  await expect(page.locator('input[readonly]').first()).toHaveValue(/^26-27\//)
  await page.getByRole('button',{name:/add/i}).first().click()
  await page.locator('select').nth(1).selectOption({label:'V3 QA Towel'})
  await page.getByPlaceholder('0',{exact:true}).fill('25')
  await page.getByPlaceholder('0.00').fill('5')
  await expect(page.getByText(/131\.26/).first()).toBeVisible()
})

test('temporary profile failure keeps session locked until retry', async ({page}) => {
  await page.route('**/auth/me', r => r.abort(), {times:1})
  await page.goto('/billing')
  await page.getByRole('button',{name:'Retry'}).click()
  await expect(page.getByText('Monthly Export',{exact:true}).first()).toBeVisible()
})

test('invoice preview, print and PDF download', async ({page}) => {
  test.skip(!process.env.SPN_QA_INVOICE,'Requires a dummy invoice id')
  await page.goto('/billing/'+process.env.SPN_QA_INVOICE)
  const bill=page.locator('#printable-invoice')
  await expect(bill).toContainText('638501')
  await expect(bill).toContainText('Twenty Six Paise Only')
  await page.emulateMedia({media:'print'})
  await expect(bill).toBeVisible()
  await page.emulateMedia({media:'screen'})
  const [download]=await Promise.all([page.waitForEvent('download',{timeout:45000}),
    page.getByText('Download PDF',{exact:true}).first().click()])
  const data=await readFile(await download.path())
  expect(data.subarray(0,5).toString()).toBe('%PDF-')
  expect(data.length).toBeGreaterThan(10000)
})

test('share hands one PDF to a simulated device share sheet', async ({page}) => {
  test.skip(!process.env.SPN_QA_INVOICE, 'Requires a dummy invoice id')
  await page.addInitScript(() => {
    Object.defineProperty(navigator,'userAgent',{value:'Mozilla/5.0 (Linux; Android 14) Mobile'})
    Object.defineProperty(navigator,'canShare',{value: () => true})
    Object.defineProperty(navigator,'share',{value: async ({files}) => {
      window.sharedFile = [files.length,files[0].type,files[0].size > 10000]
    }})
  })
  await page.goto('/billing/'+process.env.SPN_QA_INVOICE)
  await page.getByText('Share via WhatsApp',{exact:true}).first().click()
  await expect.poll(()=>page.evaluate(()=>window.sharedFile),{timeout:30000})
    .toEqual([1,'application/pdf',true])
})

test('range export rejects incomplete responses and renders all synthetic pages', async ({page}) => {
  let complete = false
  const invoices = Array.from({length:3}, (_,i) => ({
    companySnapshot:{companyName:'QA'},invoiceNumber:'26-27/'+(i+1),date:'2026-04-01', customerName:'Test',
    customerSnapshot:{address:'Long street '.repeat(12)+'638501'},
    items:Array.from({length:i===1?60:1},()=>({description:'Test',quantity:1,rate:1,amount:1})),
    totalAmount:1,subTotal:1
  }))
  await page.route('**/invoices/export?*', r => r.fulfill({json:{success:true,data:{
    invoices, count:complete ? 3 : 4
  }}}))
  await page.goto('/billing')
  await page.getByText('Date Range Export',{exact:true}).first().click()
  await page.locator('#range-export-from').fill('2026-04-01')
  await page.locator('#range-export-to').fill('2026-04-30')
  const button=page.getByRole('button',{name:'Export PDF'})
  await button.click()
  await expect(page.getByText(/Incomplete invoice list/)).toBeVisible()
  await expect(page.getByText(/Incomplete invoice list/)).toHaveCount(0,{timeout:8000})
  complete=true
  const ready=page.waitForEvent('download',{timeout:45000})
  await button.click()
  const download=await ready
  const data=await readFile(await download.path())
  expect((data.toString('latin1').match(/\/Type\s*\/Page\b/g)||[]).length).toBeGreaterThanOrEqual(4)
})

test('ERP screens load without browser or local API errors', async ({page}) => {
  const failures=[]
  page.on('pageerror',err=>failures.push(err.message))
  page.on('response',res=>{
    if(res.url().startsWith('http://127.0.0.1:5059/api/')&&res.status()>=400)
      failures.push([res.status(),new URL(res.url()).pathname])
  })
  for(const route of ['dashboard','workers','assignments','payments','inventory','inventory/towel-stock',
      'inventory/cone-stock','inventory/wrap-stock','master-data','more']){
    await page.goto('/'+route,{waitUntil:'networkidle'})
    expect(new URL(page.url()).pathname).toBe('/'+route)
    await expect.poll(async () => (await page.locator('#root').innerText()).trim().length).toBeGreaterThan(5)
  }
  expect(failures).toEqual([])
})

test('monthly PDF uses the selected year, month and complete response', async ({page})=>{
  await page.route('**/invoices/export?*',route=>{
    const query=new URL(route.request().url()).searchParams
    const invoices=['1','2'].map(n=>({companySnapshot:{companyName:'QA'},invoiceNumber:'26-27/'+n,date:'2026-04-02',
      customerName:'Demo',items:[{description:'Towel',rate:5,quantity:1,amount:5}],totalAmount:5}))
    return route.fulfill({json:{data:{invoices,count:query.get('month')==='4'&&query.get('year')==='2026'?2:0}}})
  })
  await page.goto('/billing')
  await page.getByText('Monthly Export',{exact:true}).first().click()
  await page.locator('#monthly-export-month').selectOption('4')
  await page.locator('#monthly-export-year').fill('2026')
  const [download]=await Promise.all([page.waitForEvent('download',{timeout:45000}),
    page.getByRole('button',{name:'Export PDF'}).click()])
  const data=await readFile(await download.path())
  expect((data.toString('latin1').match(/\/Type\s*\/Page\b/g)||[]).length).toBe(2)
})

test('legacy bank confirmation can cancel an export', async ({page}) => {
  const invoices = [{ invoiceNumber:'25-26/1',date:'2026-01-01',items:[] }]
  await page.route('**/invoices/export?*', route => route.fulfill({json:{data:{invoices,count:1}}}))
  await page.goto('/billing')
  await page.getByText('Monthly Export',{exact:true}).first().click()
  const dialog = page.waitForEvent('dialog', {timeout:15000})
  const click = page.getByRole('button',{name:'Export PDF'}).click()
  const warning = await dialog
  expect(warning.message()).toContain('25-26/1')
  await warning.dismiss()
  await click
  await expect(page.getByRole('button',{name:'Export PDF'})).toBeEnabled()
})

test('a malformed worker list never crashes the screen', async ({page}) => {
  const errors = []
  page.on('pageerror', e => errors.push(e.message))
  await page.route('**/workers*', route => {
    if (new URL(route.request().url()).pathname === '/api/workers') {
      return route.fulfill({ json: { success:true } })
    }
    return route.continue()
  })
  await page.goto('/workers', {waitUntil:'networkidle'})
  await expect(page.locator('#root')).not.toBeEmpty()
  expect(errors).toEqual([])
})
