/** Returns an Indian mobile number as +91XXXXXXXXXX, or null when it isn't one. */
export function toIndianMobile(input: string): string | null {
  const compact = input.replace(/[\s()-]/g, "");
  const match = /^(?:\+91|91|0)?([6-9]\d{9})$/.exec(compact);
  return match ? `+91${match[1]}` : null;
}

/** Written in two halves, so it is easy to check. */
export const showPhone = (phone: string): string => phone.replace(/^\+91(\d{5})(\d{5})$/, "+91 $1 $2");

export const lastFour = (phone: string): string => phone.slice(-4);

export function maskPhone(lastFourDigits: string): string {
  return `+91 ••••••${lastFourDigits}`;
}
