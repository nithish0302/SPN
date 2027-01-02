// Use only the customer's own billing PIN, never a different shipping destination.
function billingAddress({ address = "", pincode }) {
  const text = (address || "").trim();
  const pin = String(pincode || "").trim();
  if (!/^\d{6}$/.test(pin) || /\b\d{3}\s?\d{3}\b[.,\s]*$/.test(text)) return text;
  const partial = text.match(/\b(\d{5})$/);
  if (partial && pin.startsWith(partial[1])) return text.slice(0, -5) + pin;
  return [text, pin].filter(Boolean).join(" ");
}

module.exports = billingAddress;
