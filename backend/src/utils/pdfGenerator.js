const PDFDocument = require("pdfkit-table");

const generateInvoicePdfStream = (invoice, setting, res) => {
  const doc = new PDFDocument({ margin: 30, size: "A4" });
  
  res.setHeader("Content-Type", "application/pdf");
  res.setHeader("Content-Disposition", `attachment; filename=Invoice-${invoice.invoiceNumber}.pdf`);

  doc.pipe(res);

  // Header: Company Info
  doc.fontSize(20).text(setting.companyName, { align: "center" });
  doc.fontSize(10).text(setting.address, { align: "center" });
  doc.text(`GSTIN: ${setting.gstNumber}`, { align: "center" });
  if (setting.phone) {
    doc.text(`Phone: ${setting.phone}`, { align: "center" });
  }
  
  doc.moveDown();
  doc.fontSize(16).text("TAX INVOICE", { align: "center", underline: true });
  doc.moveDown();

  const startY = doc.y;

  // Left column: Bill To
  doc.fontSize(10).font("Helvetica-Bold").text("Billed To (Buyer):", 30, startY);
  doc.font("Helvetica").text(invoice.customerName);
  doc.text(invoice.customerAddress || "");
  
  // Right column: Invoice details
  doc.font("Helvetica-Bold").text("Invoice No:", 350, startY);
  doc.font("Helvetica").text(invoice.invoiceNumber, 420, startY);
  
  doc.font("Helvetica-Bold").text("Invoice Date:", 350, startY + 15);
  const dateStr = invoice.invoiceDate.toISOString().split('T')[0];
  doc.font("Helvetica").text(dateStr, 420, startY + 15);

  doc.font("Helvetica-Bold").text("Vehicle No:", 350, startY + 30);
  doc.font("Helvetica").text(invoice.vehicleNumber || "N/A", 420, startY + 30);

  doc.moveDown(2);
  const shipToY = doc.y;

  // Consignee
  doc.font("Helvetica-Bold").text("Shipped To (Consignee):", 30, shipToY);
  doc.font("Helvetica").text(invoice.consigneeName || invoice.customerName);
  doc.text(invoice.consigneeAddress || invoice.customerAddress || "");

  doc.moveDown(2);

  // Table
  const table = {
    title: "Line Items",
    headers: [
      { label: "Description", property: "desc", width: 220 },
      { label: "HSN", property: "hsn", width: 60 },
      { label: "Rate", property: "rate", width: 60, align: "right" },
      { label: "Qty", property: "qty", width: 60, align: "right" },
      { label: "Amount", property: "amount", width: 80, align: "right" },
    ],
    datas: invoice.lineItems.map(item => ({
      desc: `${item.towelTypeName} - ${item.colorName}`,
      hsn: item.hsn || "",
      rate: Number(item.rate).toFixed(2),
      qty: item.quantity.toString(),
      amount: Number(item.amount).toFixed(2)
    }))
  };

  doc.table(table, {
    prepareHeader: () => doc.font("Helvetica-Bold").fontSize(10),
    prepareRow: () => doc.font("Helvetica").fontSize(10),
  });

  // Totals
  doc.moveDown();
  const totalsX = 350;
  
  doc.font("Helvetica-Bold");
  doc.text("Subtotal:", totalsX, doc.y);
  doc.text(Number(invoice.subtotal).toFixed(2), 450, doc.y, { align: "right", width: 80 });
  
  doc.text("Tax Amount:", totalsX, doc.y + 15);
  doc.text(Number(invoice.taxAmount).toFixed(2), 450, doc.y + 15, { align: "right", width: 80 });

  doc.text("Total Amount:", totalsX, doc.y + 30);
  doc.text(Number(invoice.totalAmount).toFixed(2), 450, doc.y + 30, { align: "right", width: 80 });
  
  // Bank Details if setting exists
  if (setting.bankDetails && setting.bankDetails.accountNumber) {
    doc.moveDown(3);
    doc.font("Helvetica-Bold").text("Bank Details:", 30, doc.y);
    doc.font("Helvetica").text(`Bank Name: ${setting.bankDetails.bankName}`);
    doc.text(`Account Name: ${setting.bankDetails.accountName}`);
    doc.text(`Account No: ${setting.bankDetails.accountNumber}`);
    doc.text(`IFSC: ${setting.bankDetails.ifsc}`);
  }

  // Footer / Signature
  doc.moveDown(4);
  doc.font("Helvetica-Bold").text(`For ${setting.companyName}`, 350, doc.y, { align: "center", width: 200 });
  doc.moveDown(3);
  doc.font("Helvetica").text("Authorized Signatory", 350, doc.y, { align: "center", width: 200 });

  doc.end();
};

module.exports = { generateInvoicePdfStream };
