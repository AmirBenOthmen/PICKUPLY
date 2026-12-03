import i18n from 'i18next';
import '../i18n';
import { ApiError } from '../lib/api';
import { errorMessage } from '../lib/errors';

describe('translated errors (staff app)', () => {
  afterAll(async () => {
    await i18n.changeLanguage('fr');
  });

  it('uses the short scanner labels, then the shared mapping', async () => {
    await i18n.changeLanguage('en');
    const t = i18n.t.bind(i18n);
    expect(errorMessage(t, new ApiError(409, 'ALREADY_PICKED_UP', 'Order #12 was'))).toBe(
      'Already picked up',
    );
    expect(errorMessage(t, new ApiError(409, 'INVALID_TRANSITION', 'Cannot move'))).toBe(
      'This status change is not possible for this order.',
    );
    await i18n.changeLanguage('ar');
    expect(errorMessage(i18n.t.bind(i18n), new ApiError(409, 'CANNOT_CANCEL', 'raw'))).toBe(
      'لم يعد بالإمكان إلغاء هذا الطلب.',
    );
    expect(errorMessage(i18n.t.bind(i18n), new Error('boom'))).toBe(
      'حدث خطأ ما. يرجى المحاولة مرة أخرى.',
    );
  });
});
