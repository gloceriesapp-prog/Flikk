import { ApiError, apiRequest } from '../src/api/client';
import { fetchCustomerOnboarding } from '../src/features/customer-onboarding/api';

jest.mock('../src/api/client', () => ({
  ApiError: class ApiError extends Error {
    constructor(status: number, code: string, message: string) { super(message); Object.assign(this, { status, code }); }
  },
  apiRequest: jest.fn(),
}));
const request = jest.mocked(apiRequest);
beforeEach(() => request.mockReset());
it('keeps the server-owned unfinished onboarding state', async () => {
  request.mockResolvedValue({ required: true, step: 'name', name: null, age: null });
  expect(await fetchCustomerOnboarding()).toMatchObject({ required: true, step: 'name' });
  expect(request).toHaveBeenCalledTimes(1);
});
it('allows the legacy app flow only after an authenticated account check on a missing route', async () => {
  request.mockRejectedValueOnce(new ApiError(404, 'UNKNOWN_ERROR', 'Missing route'));
  request.mockResolvedValueOnce({ phone: 'test-phone', name: 'Asha', role: 'customer' });
  expect(await fetchCustomerOnboarding()).toEqual({ required: false, step: 'complete', name: 'Asha', age: null, supported: false });
  expect(request).toHaveBeenNthCalledWith(2, '/auth/me', { signal: undefined });
});
it.each([401, 403, 500, 503])('does not skip setup after HTTP %s', async status => {
  request.mockRejectedValue(new ApiError(status, 'ONBOARDING_UNAVAILABLE', 'Failed'));
  await expect(fetchCustomerOnboarding()).rejects.toBeInstanceOf(ApiError);
  expect(request).toHaveBeenCalledTimes(1);
});
it('does not treat a missing account or malformed response as a legacy server', async () => {
  request.mockRejectedValueOnce(new ApiError(404, 'CUSTOMER_NOT_FOUND', 'Missing account'));
  await expect(fetchCustomerOnboarding()).rejects.toBeInstanceOf(ApiError);
  expect(request).toHaveBeenCalledTimes(1);
  request.mockReset().mockResolvedValue({ required: false });
  await expect(fetchCustomerOnboarding()).rejects.toThrow('Could not load');
  expect(request).toHaveBeenCalledTimes(1);
});
it('keeps errors visible when the upgraded server advertises setup or account verification fails', async () => {
  request.mockRejectedValueOnce(new ApiError(404, 'UNKNOWN_ERROR', 'Missing route'));
  request.mockResolvedValueOnce({ phone: 'test-phone', name: null, role: 'customer', customer_onboarding_supported: true });
  await expect(fetchCustomerOnboarding()).rejects.toThrow('Could not load');
  request.mockReset().mockRejectedValueOnce(new ApiError(404, 'UNKNOWN_ERROR', 'Missing route'));
  request.mockRejectedValueOnce(new ApiError(401, 'SESSION_EXPIRED', 'Sign in again'));
  await expect(fetchCustomerOnboarding()).rejects.toThrow('Sign in again');
});
it('does not grant the customer app flow to a different account role', async () => {
  request.mockRejectedValueOnce(new ApiError(404, 'UNKNOWN_ERROR', 'Missing route'));
  request.mockResolvedValueOnce({ phone: 'test-phone', name: null, role: 'store_owner' });
  await expect(fetchCustomerOnboarding()).rejects.toThrow('Could not load');
});
