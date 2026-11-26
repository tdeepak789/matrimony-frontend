import { PlanContactAccess } from '../api/models/plan-contact-access';
import { PlanPhotoAccess } from '../api/models/plan-photo-access';

export const PHOTO_ACCESS_LABELS: Record<PlanPhotoAccess, string> = {
  PrimaryOnly: 'Main photo only',
  All: 'All photos',
};

export const CONTACT_ACCESS_LABELS: Record<PlanContactAccess, string> = {
  Never: 'Not included',
  AfterAccepted: 'After an interest is accepted',
  Always: 'Always',
};

export const SHARE_PROFILE_LINK = 'shareProfileLink';

/** Which plan-lockable field each filter row reads (keys from the API catalog). */
export const FILTER_FIELD: Record<string, string> = {
  incomeMinLakh: 'income',
  heightMinCm: 'height',
  educationIds: 'education',
  occupationTypeIds: 'occupationType',
  occupationIds: 'occupation',
  dietIds: 'diet',
  workCountryIds: 'workPlace',
  nativeStateIds: 'nativePlace',
};
