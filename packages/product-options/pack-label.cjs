// Bunches/boxes use counted pc variants in the existing inventory schema.
// Preserve their explicit retail label without mislabelling kg/g pack sizes.
function packLabel(unitType, quantity, retailLabel) {
  const label = typeof retailLabel === 'string' ? retailLabel.trim().toLowerCase() : '';
  if (unitType === 'pc' && Number(quantity) === 1 && /^1 (bunch|box)$/.test(label)) return label;
  const amount = Number.isInteger(Number(quantity)) ? String(Number(quantity)) : Number(quantity).toFixed(2).replace(/\.?0+$/, '');
  return `${amount} ${unitType === 'l' ? 'L' : unitType}`;
}
module.exports = { packLabel };
