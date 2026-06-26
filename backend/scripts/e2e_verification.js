const assert = require('assert');
const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');
require('dotenv').config({ path: require('path').resolve(__dirname, '../.env') });

const API = 'http://localhost:5000/api';
let token = '';

const fetchApi = async (method, path, body = null) => {
  const headers = {
    'Content-Type': 'application/json'
  };
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(`${API}${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : null
  });

  const data = await res.json();
  if (!res.ok) {
    if (data.errors) console.error("Validation errors:", data.errors);
    throw new Error(data.message || `HTTP error ${res.status}`);
  }
  return data;
};

const log = (msg) => console.log(`[E2E] ${msg}`);
const errLog = (msg) => console.error(`[ERROR] ${msg}`);

async function runTests() {
  try {
    log('Connecting to DB to generate token...');
    await mongoose.connect(process.env.MONGO_URI);
    const { User } = require('../src/models');
    const adminUser = await User.findOne({ role: 'admin' });
    if (!adminUser) throw new Error("No admin user found");
    
    const jwtSecret = process.env.JWT_SECRET || 'fallback_super_secret_key_12345';
    token = jwt.sign({ id: adminUser._id }, jwtSecret, { expiresIn: '1h' });
    assert.ok(token, 'Failed to generate token');
    await mongoose.disconnect();

    // 2. Fetch Master Data
    log('Fetching master data...');
    const workers = (await fetchApi('GET', '/workers')).data;
    const nithish = workers.find(w => w.name === 'Nithish');
    
    const machines = (await fetchApi('GET', `/workers/${nithish._id}/machines`)).data;
    const m01 = machines[0];

    const warps = (await fetchApi('GET', `/warps?machineId=${m01._id}&status=active`)).data;
    const activeWarp = warps[0];
    assert.ok(activeWarp, 'No active warp found for M-01');

    const towelTypeId = activeWarp.towelTypeId._id || activeWarp.towelTypeId;
    
    // Check initial stock and worker balance
    const initialTowelStock = (await fetchApi('GET', '/towel-stocks')).data.find(s => 
      (s.towelTypeId._id || s.towelTypeId) === towelTypeId && (s.colorId._id || s.colorId) === (activeWarp.colorId._id || activeWarp.colorId)
    ) || { quantity: 0 };
    
    const initialWorkerBalance = nithish.pendingBalance;

    // 3. Create Production Entry
    log('Creating Production Entry...');
    const prodRes = await fetchApi('POST', '/production', {
      machineId: m01._id,
      productionDate: new Date().toISOString(),
      rows: [
        { towelTypeId: towelTypeId, quantity: 100 }
      ],
      notes: "E2E Test Production"
    });
    const prodId = prodRes.data._id;
    assert.ok(prodId, 'Production creation failed');

    // Verify Stock Updates
    let updatedTowelStock = (await fetchApi('GET', '/towel-stocks')).data.find(s => 
      (s.towelTypeId._id || s.towelTypeId) === towelTypeId && (s.colorId._id || s.colorId) === (activeWarp.colorId._id || activeWarp.colorId)
    );
    assert.strictEqual(updatedTowelStock.quantity, initialTowelStock.quantity + 100, 'Towel stock not incremented by 100');

    // Verify Worker Balance
    const updatedNithish = (await fetchApi('GET', `/workers/${nithish._id}`)).data;
    // We assume rate is 2.50. 100 * 2.5 = 250
    assert.strictEqual(updatedNithish.pendingBalance, initialWorkerBalance + 250, 'Worker balance not incremented by 250');

    // 4. Edit Production Entry
    log('Editing Production Entry...');
    await fetchApi('PATCH', `/production/${prodId}`, {
      rows: [
        { towelTypeId: towelTypeId, quantity: 150 }
      ],
      notes: "Edited E2E"
    });

    updatedTowelStock = (await fetchApi('GET', '/towel-stocks')).data.find(s => 
      (s.towelTypeId._id || s.towelTypeId) === towelTypeId && (s.colorId._id || s.colorId) === (activeWarp.colorId._id || activeWarp.colorId)
    );
    assert.strictEqual(updatedTowelStock.quantity, initialTowelStock.quantity + 150, 'Towel stock not updated to 150');

    const editedNithish = (await fetchApi('GET', `/workers/${nithish._id}`)).data;
    assert.strictEqual(editedNithish.pendingBalance, initialWorkerBalance + 375, 'Worker balance not updated to 375');

    // 5. Create Invoice
    log('Creating Invoice...');
    const customers = (await fetchApi('GET', '/customers')).data;
    const cust1 = customers[0];
    const initCustBalance = cust1.outstandingBalance || 0;

    const invRes = await fetchApi('POST', '/invoices', {
      customerId: cust1._id,
      invoiceDate: new Date().toISOString(),
      rows: [
        { towelTypeId: towelTypeId, colorId: activeWarp.colorId._id || activeWarp.colorId, quantity: 50 }
      ],
      notes: "E2E Invoice"
    });
    const invId = invRes.data._id;
    assert.ok(invId, 'Invoice creation failed');

    // Check Stock Deduction
    let postInvStock = (await fetchApi('GET', '/towel-stocks')).data.find(s => 
      (s.towelTypeId._id || s.towelTypeId) === towelTypeId && (s.colorId._id || s.colorId) === (activeWarp.colorId._id || activeWarp.colorId)
    );
    assert.strictEqual(postInvStock.quantity, initialTowelStock.quantity + 100, 'Stock not deducted by 50');

    // Check Customer Balance
    const updatedCust = (await fetchApi('GET', `/customers/${cust1._id}`)).data;
    const invAmount = invRes.data.totalAmount;
    assert.strictEqual(updatedCust.outstandingBalance, initCustBalance + invAmount, 'Customer balance not updated');

    // 6. Record Customer Payment (Partial)
    log('Recording Customer Payment...');
    const payRes = await fetchApi('POST', '/customer-payments', {
      customerId: cust1._id,
      totalAmount: invAmount / 2,
      allocations: [
        { invoiceId: invId, allocatedAmount: invAmount / 2 }
      ],
      paymentDate: new Date().toISOString(),
      paymentMethod: "cash"
    });
    const payId = payRes.data._id;
    
    const postPayCust = (await fetchApi('GET', `/customers/${cust1._id}`)).data;
    assert.strictEqual(postPayCust.outstandingBalance, updatedCust.outstandingBalance - (invAmount / 2), 'Customer balance not reduced by payment');

    // Check Invoice Status
    const invAfterPay = (await fetchApi('GET', `/invoices/${invId}`)).data;
    assert.strictEqual(invAfterPay.paymentStatus, 'partial', 'Invoice status not partial');

    // 7. Void Customer Payment
    log('Voiding Customer Payment...');
    await fetchApi('POST', `/customer-payments/${payId}/void`, { reason: 'Test' });
    const voidPayCust = (await fetchApi('GET', `/customers/${cust1._id}`)).data;
    assert.strictEqual(voidPayCust.outstandingBalance, updatedCust.outstandingBalance, 'Customer balance not restored after voiding payment');

    // 8. Void Invoice
    log('Voiding Invoice...');
    await fetchApi('POST', `/invoices/${invId}/void`, { reason: 'Test void invoice' });
    
    // Check stock restored
    const voidInvStock = (await fetchApi('GET', '/towel-stocks')).data.find(s => 
      (s.towelTypeId._id || s.towelTypeId) === towelTypeId && (s.colorId._id || s.colorId) === (activeWarp.colorId._id || activeWarp.colorId)
    );
    assert.strictEqual(voidInvStock.quantity, initialTowelStock.quantity + 150, 'Stock not restored after voiding invoice');

    // 9. Void Production Entry
    log('Voiding Production Entry...');
    await fetchApi('POST', `/production/${prodId}/void`, { reason: 'Test void prod' });

    // Verify completely restored
    const finalStock = (await fetchApi('GET', '/towel-stocks')).data.find(s => 
      (s.towelTypeId._id || s.towelTypeId) === towelTypeId && (s.colorId._id || s.colorId) === (activeWarp.colorId._id || activeWarp.colorId)
    );
    assert.strictEqual(finalStock.quantity, initialTowelStock.quantity, 'Stock not completely restored');

    const finalNithish = (await fetchApi('GET', `/workers/${nithish._id}`)).data;
    assert.strictEqual(finalNithish.pendingBalance, initialWorkerBalance, 'Worker balance not completely restored');

    log('ALL E2E TESTS PASSED SUCCESSFULLY! ✅');

  } catch (error) {
    errLog(error.response?.data?.message || error.message);
    if (error.response?.data) console.error(error.response.data);
    if (error.stack) console.error(error.stack);
  }
}

runTests();
