const fs = require('fs');
const path = require('path');

const applyAdminToAll = [
  "color.routes.js",
  "setting.routes.js",
  "towelType.routes.js",
  "warp.routes.js"
];

const applyAdminToMutations = [
  "worker.routes.js",
  "customer.routes.js"
];

const applyAdminToEditsAndVoids = [
  "production.routes.js",
  "invoice.routes.js"
];

const applyAdminToVoidsOnly = [
  "customer-payment.routes.js",
  "worker-payment.routes.js"
];

const processFile = (filename, type) => {
  const filePath = path.join(__dirname, 'src', 'routes', filename);
  if (!fs.existsSync(filePath)) return;

  let content = fs.readFileSync(filePath, 'utf-8');

  // Skip if already applied
  if (content.includes('requireAdmin')) return;

  // Insert requireAdmin import below requireUser
  content = content.replace(
    'const requireUser = require("../middleware/requireUser");',
    'const requireUser = require("../middleware/requireUser");\nconst requireAdmin = require("../middleware/requireAdmin");'
  );

  if (type === 'ALL') {
    content = content.replace(
      'router.use(requireUser);',
      'router.use(requireUser);\nrouter.use(requireAdmin);'
    );
  } else if (type === 'MUTATIONS') {
    // For worker and customer, replace router.post and router.patch with requireAdmin
    // Because they have multiple routes, we prepend requireAdmin
    content = content.replace(/router\.post\("\/",\s*(validate\([^)]+\),\s*)?/g, (match, p1) => {
      return `router.post("/", ${p1 || ""}requireAdmin, `;
    });
    content = content.replace(/router\.patch\("\/:id",\s*(validate\([^)]+\),\s*)?/g, (match, p1) => {
      return `router.patch("/:id", ${p1 || ""}requireAdmin, `;
    });
    // Specifically handle rate routes in customer/worker
    content = content.replace(/router\.post\("\/:id\/rates",\s*(validate\([^)]+\),\s*)?/g, (match, p1) => {
      return `router.post("/:id/rates", ${p1 || ""}requireAdmin, `;
    });
    content = content.replace(/router\.patch\("\/:id\/rates\/:rateId",\s*(validate\([^)]+\),\s*)?/g, (match, p1) => {
      return `router.patch("/:id/rates/:rateId", ${p1 || ""}requireAdmin, `;
    });
    // Add requireAdmin to edit machine in worker routes
    content = content.replace(/router\.post\("\/:id\/machines",\s*(validate\([^)]+\),\s*)?/g, (match, p1) => {
      return `router.post("/:id/machines", ${p1 || ""}requireAdmin, `;
    });
    content = content.replace(/router\.patch\("\/:id\/machines\/:machineId",\s*(validate\([^)]+\),\s*)?/g, (match, p1) => {
      return `router.patch("/:id/machines/:machineId", ${p1 || ""}requireAdmin, `;
    });
  } else if (type === 'EDITS_VOIDS') {
    content = content.replace(/router\.patch\("\/:id",\s*(validate\([^)]+\),\s*)?/g, (match, p1) => {
      return `router.patch("/:id", ${p1 || ""}requireAdmin, `;
    });
    content = content.replace(/router\.post\("\/:id\/void",\s*(validate\([^)]+\),\s*)?/g, (match, p1) => {
      return `router.post("/:id/void", ${p1 || ""}requireAdmin, `;
    });
  } else if (type === 'VOIDS') {
    content = content.replace(/router\.post\("\/:id\/void",\s*(validate\([^)]+\),\s*)?/g, (match, p1) => {
      return `router.post("/:id/void", ${p1 || ""}requireAdmin, `;
    });
  }

  fs.writeFileSync(filePath, content);
};

applyAdminToAll.forEach(f => processFile(f, 'ALL'));
applyAdminToMutations.forEach(f => processFile(f, 'MUTATIONS'));
applyAdminToEditsAndVoids.forEach(f => processFile(f, 'EDITS_VOIDS'));
applyAdminToVoidsOnly.forEach(f => processFile(f, 'VOIDS'));

console.log("Applied requireAdmin to all specified routes successfully.");
