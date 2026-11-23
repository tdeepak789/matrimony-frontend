import { ProfileCreatedFor } from '../api/models/profile-created-for';

export const CREATED_FOR_OPTIONS: { value: ProfileCreatedFor; label: string }[] = [
  { value: 'Self', label: 'Myself' },
  { value: 'Parent', label: 'My son or daughter (as a parent)' },
  { value: 'Sibling', label: 'My brother or sister' },
  { value: 'Relative', label: 'A relative' },
  { value: 'Friend', label: 'A friend' },
];

export const MARITAL_OPTIONS = [
  { value: 'NeverMarried', label: 'Never married' },
  { value: 'Divorced', label: 'Divorced' },
  { value: 'Widowed', label: 'Widowed' },
] as const;

/** Temporary fixed list. Replaced by the managed metadata API in the next slice. */
export const MOTHER_TONGUES = ['Telugu', 'Tamil', 'Kannada', 'Malayalam', 'Hindi', 'Marathi'];
