const mongoose = require("mongoose");
require("dotenv").config({ path: require("path").resolve(__dirname, "../.env") });
const {
  User,
  Color,
  TowelType,
  Worker,
  Machine,
  WorkerRate,
  Customer,
  CustomerRate,
  Warp,
  ConeStock,
  ProductionEntry,
  TowelStock,
  Invoice,
  CustomerPayment,
  WorkerPayment,
} = require("../src/models");

const connectDB = async () => {
  try {
    await mongoose.connect(process.env.MONGO_URI);
    console.log("MongoDB Connected");
  } catch (error) {
    console.error("MongoDB Connection Error:", error);
    process.exit(1);
  }
};

const seedData = async () => {
  try {
    await connectDB();

    console.log("Fetching Admin user for audit fields...");
    let adminUser = await User.findOne({ role: "admin" });
    if (!adminUser) {
      console.log("No admin user found. Creating a default admin user...");
      adminUser = await User.create({
        name: "Admin",
        username: "admin",
        password: "password123", // Pre-hash validation not applied here directly if using raw creation, assuming pre-save hook handles it
        role: "admin",
        isActive: true,
      });
    }
    const adminId = adminUser._id;

    console.log("Clearing existing master and operational data (Keeping Users)...");
    await Promise.all([
      Color.deleteMany({}),
      TowelType.deleteMany({}),
      Worker.deleteMany({}),
      Machine.deleteMany({}),
      WorkerRate.deleteMany({}),
      Customer.deleteMany({}),
      CustomerRate.deleteMany({}),
      Warp.deleteMany({}),
      ConeStock.deleteMany({}),
      ProductionEntry.deleteMany({}),
      TowelStock.deleteMany({}),
      Invoice.deleteMany({}),
      CustomerPayment.deleteMany({}),
      WorkerPayment.deleteMany({}),
    ]);
    console.log("Collections cleared.");

    // 1. COLORS
    console.log("Creating Colors...");
    const colors = await Color.insertMany([
      { name: "White", colorType: "warp", isActive: true, createdBy: adminId },
      { name: "Red", colorType: "warp", isActive: true, createdBy: adminId },
      { name: "Blue", colorType: "warp", isActive: true, createdBy: adminId },
      { name: "Green", colorType: "warp", isActive: true, createdBy: adminId },
      { name: "Yellow", colorType: "warp", isActive: true, createdBy: adminId },
      { name: "Black", colorType: "cone", isActive: true, createdBy: adminId },
      { name: "Orange", colorType: "cone", isActive: true, createdBy: adminId },
    ]);

    const warpColors = colors.filter(c => c.colorType === "warp");

    // 2. TOWEL TYPES
    console.log("Creating Towel Types...");
    const towelTypes = await TowelType.insertMany([
      { name: "Cotton Towel", category: "cotton", requiresWarpNumber: true, isActive: true, createdBy: adminId },
      { name: "Catlook Towel", category: "catlook", requiresWarpNumber: false, isActive: true, createdBy: adminId },
      { name: "Premium Bath Towel", category: "cotton", requiresWarpNumber: true, isActive: true, createdBy: adminId },
    ]);

    // 3. WORKERS & WORKER RATES
    console.log("Creating Workers and Rates...");
    const workerNames = ["Nithish", "Mani", "Ramesh"];
    const workers = [];
    
    for (const name of workerNames) {
      const worker = await Worker.create({
        name,
        mobileNumber: `987654321${workerNames.indexOf(name)}`,
        idProofUrl: "",
        capableTowelTypeIds: towelTypes.map(tt => tt._id),
        totalEarnings: 0,
        totalPaid: 0,
        pendingBalance: 0,
        isActive: true,
        createdBy: adminId,
      });
      workers.push(worker);

      await WorkerRate.create({
        workerId: worker._id,
        perTowelRate: 2.50 + workerNames.indexOf(name) * 0.50, // 2.50, 3.00, 3.50
        effectiveFrom: new Date("2020-01-01"),
        effectiveTo: null,
        createdBy: adminId,
      });
    }

    // 4. MACHINES
    console.log("Creating Machines...");
    const machines = [];
    let machineCounter = 1;
    for (const worker of workers) {
      for (let i = 0; i < 2; i++) {
        const machine = await Machine.create({
          workerId: worker._id,
          machineNumber: `M-${String(machineCounter).padStart(2, "0")}`,
          label: `Loom ${machineCounter}`,
          isActive: true,
          createdBy: adminId,
        });
        machines.push(machine);
        machineCounter++;
      }
    }

    // 5. WARPS
    console.log("Creating Warps and Assigning to Machines...");
    for (let i = 0; i < machines.length; i++) {
      const machine = machines[i];
      const worker = workers.find(w => w._id.toString() === machine.workerId.toString());
      const towelType = towelTypes[i % towelTypes.length];
      const color = warpColors[i % warpColors.length];
      
      const requiresWarpNumber = towelType.requiresWarpNumber;

      await Warp.create({
        towelTypeId: towelType._id,
        towelTypeName: towelType.name,
        warpNumber: requiresWarpNumber ? `WP-${String(i+1).padStart(3, "0")}` : null,
        beamNumber: requiresWarpNumber ? `BM-${String(i+1).padStart(3, "0")}` : `BM-CAT-${i+1}`,
        colorId: color._id,
        colorName: color.name,
        weight: 50.5,
        length: 5000,
        status: "active",
        assignedWorkerId: worker._id,
        assignedMachineId: machine._id,
        assignedMachineNumber: machine.machineNumber,
        assignedAt: new Date(),
        assignmentHistory: [{
          workerId: worker._id,
          machineId: machine._id,
          machineNumber: machine.machineNumber,
          action: "assigned",
          assignedAt: new Date(),
          assignedBy: adminId,
        }],
        createdBy: adminId,
      });
    }

    // 6. CUSTOMERS & CUSTOMER RATES
    console.log("Creating Customers and Rates...");
    const customerNames = ["Local Retailer", "Wholesale Dist"];
    const customers = [];

    for (const name of customerNames) {
      const customer = await Customer.create({
        name,
        companyName: `${name} Enterprises`,
        mobileNumber: `912345678${customerNames.indexOf(name)}`,
        address: "123 Main Street, Market Area",
        totalInvoiced: 0,
        totalPaid: 0,
        pendingBalance: 0,
        isActive: true,
        createdBy: adminId,
      });
      customers.push(customer);

      for (const towelType of towelTypes) {
        await CustomerRate.create({
          customerId: customer._id,
          towelTypeId: towelType._id,
          towelTypeName: towelType.name,
          rate: 15.00 + (towelTypes.indexOf(towelType) * 5), // 15, 20, 25
          effectiveFrom: new Date("2020-01-01"),
          effectiveTo: null,
          createdBy: adminId,
        });
      }
    }

    console.log("Seed data generated successfully.");
    process.exit(0);

  } catch (error) {
    console.error("Seed execution failed:", error);
    process.exit(1);
  }
};

seedData();
