import { Prisma } from '@prisma/client';

export type Account = { id: string; role: string };
export type AccountRequest = { user: Account };

// Legacy records without an owner remain visible only to an administrator.
export function medicationScope(account: Account): Prisma.MedicationWhereInput {
  return account.role === 'ADMIN'
    ? { OR: [{ user_id: account.id }, { user_id: null }] }
    : { user_id: account.id };
}
