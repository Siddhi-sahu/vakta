/** Returns an Indian mobile number as +91XXXXXXXXXX, or null when it isn't one. */
export function toIndianMobile(input: string): string | null {
  const compact = input.replace(/[\s()-]/g, "");
  const match = /^(?:\+91|91|0)?([6-9]\d{9})$/.exec(compact);
  return match ? `+91${match[1]}` : null;
}

export function maskPhone(phone: string): string {
  return `+91 ••••••${phone.slice(-4)}`;
}
