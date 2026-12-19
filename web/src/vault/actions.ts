import type * as Session from './session';

const load = () => import('./session');

export const createVault: typeof Session.create = async (...args) => (await load()).create(...args);
export const unlockVault: typeof Session.unlock = async (...args) => (await load()).unlock(...args);
export const setNewPassword: typeof Session.setNewPassword = async (...args) => (await load()).setNewPassword(...args);
export const renewRecoveryCode: typeof Session.renewCode = async (...args) => (await load()).renewCode(...args);
