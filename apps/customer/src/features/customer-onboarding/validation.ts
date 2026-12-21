export const validCustomerName = (value: string) => !!value.trim() && value.trim().length <= 100 && !/[\u0000-\u001f\u007f]/.test(value);
export const validCustomerEmail = (value: string) => !value.trim() || (value.trim().length <= 254 && /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(value.trim()));
