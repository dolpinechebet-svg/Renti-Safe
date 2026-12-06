export function maskPhone(phone: string): string {
  let digits = phone.replace(/\D/g, "");
  if (digits.startsWith("254") && digits.length === 12) {
    digits = `0${digits.slice(3)}`;
  }
  if (digits.length < 7) return "••• XXX •••";
  return `${digits.slice(0, 4)} XXX ${digits.slice(-3)}`;
}
