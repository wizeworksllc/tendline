/**
 * CLIENT-04, PLAT-07: whether a phone number can be dialed in the United States.
 * A North American number has 10 digits (an 11th "1" in front is allowed) and
 * neither its area code nor its exchange starts with 0 or 1, so a placeholder
 * such as "(000) 000-0000" is not one. Three-digit service numbers (911, 988)
 * count. The crisis card prints only a number that passes.
 */
export function isDialablePhone(value: string | null | undefined): boolean {
  if (!value) return false;
  const digits = value.replace(/\D/g, "");
  if (/^[2-9]11$|^988$/.test(digits)) return true;
  const ten = digits.length === 11 && digits.startsWith("1") ? digits.slice(1) : digits;
  return /^[2-9]\d{2}[2-9]\d{6}$/.test(ten);
}
