import { OptionalJwtAuthGuard } from './optional-jwt-auth.guard';

describe('OptionalJwtAuthGuard', () => {
  const guard = new OptionalJwtAuthGuard();

  it('returns null when an error occurs or user is missing', () => {
    expect(guard.handleRequest(new Error('invalid token'), null)).toBeNull();
    expect(guard.handleRequest(null, false)).toBeNull();
    expect(guard.handleRequest(null, undefined)).toBeNull();
  });

  it('returns the authenticated user when present without errors', () => {
    const user = { id: 'u1', displayName: 'Laura M.' };
    expect(guard.handleRequest(null, user)).toEqual(user);
  });
});
