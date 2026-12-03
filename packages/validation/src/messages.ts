import { z } from 'zod';

export type ValidationLanguage = 'fr' | 'en' | 'ar';

/**
 * Validation messages shown to users, in the three app languages. Generic keys cover Zod's
 * built-in checks; the upper-case keys are the custom rules of the shared schemas.
 */
export const VALIDATION_MESSAGES = {
  fr: {
    required: 'Ce champ est obligatoire.',
    invalid: 'Valeur invalide.',
    tooShort: 'Au moins {{min}} caractères.',
    tooLong: 'Au plus {{max}} caractères.',
    tooSmall: 'La valeur doit être au moins {{min}}.',
    tooBig: 'La valeur doit être au plus {{max}}.',
    notInteger: 'Entrez un nombre entier.',
    notNumber: 'Entrez un nombre.',
    tooFew: 'Choisissez au moins {{min}} élément(s).',
    tooMany: 'Choisissez au plus {{max}} élément(s).',
    email: 'Adresse e-mail invalide.',
    url: 'Adresse web invalide.',
    date: 'Date invalide.',
    option: 'Choisissez une option de la liste.',
    PHONE_INVALID: 'Numéro de téléphone invalide.',
    PASSWORD_LETTER: 'Le mot de passe doit contenir une lettre.',
    PASSWORD_DIGIT: 'Le mot de passe doit contenir un chiffre.',
    TIME_FORMAT: 'Heure au format HH:mm (24 h).',
    SLUG_FORMAT: 'Lettres minuscules, chiffres et tirets uniquement.',
    PROMO_CODE_FORMAT: 'Lettres majuscules, chiffres et tirets (3 à 30).',
    PERCENT_MAX: 'Un pourcentage ne peut pas dépasser 100.',
    END_BEFORE_START: 'La fin doit être après le début.',
    RANGE_ORDER: 'La date de début doit précéder la date de fin.',
    RANGE_TOO_LONG: 'La période est limitée à un an.',
    MIN_GT_MAX: 'Le minimum doit être inférieur ou égal au maximum.',
    MIN_GT_EXTRAS: 'Le minimum dépasse le nombre d’options.',
    ONE_DEFAULT_VARIANT: 'Une seule variante peut être par défaut.',
    SAME_OPEN_CLOSE: 'L’ouverture et la fermeture doivent être différentes.',
  },
  en: {
    required: 'This field is required.',
    invalid: 'Invalid value.',
    tooShort: 'At least {{min}} characters.',
    tooLong: 'At most {{max}} characters.',
    tooSmall: 'Must be at least {{min}}.',
    tooBig: 'Must be at most {{max}}.',
    notInteger: 'Enter a whole number.',
    notNumber: 'Enter a number.',
    tooFew: 'Choose at least {{min}} item(s).',
    tooMany: 'Choose at most {{max}} item(s).',
    email: 'Invalid email address.',
    url: 'Invalid web address.',
    date: 'Invalid date.',
    option: 'Choose an option from the list.',
    PHONE_INVALID: 'Invalid phone number.',
    PASSWORD_LETTER: 'The password must contain a letter.',
    PASSWORD_DIGIT: 'The password must contain a digit.',
    TIME_FORMAT: 'Time as HH:mm (24h).',
    SLUG_FORMAT: 'Lowercase letters, numbers and dashes only.',
    PROMO_CODE_FORMAT: 'Capital letters, digits and dashes (3–30).',
    PERCENT_MAX: 'A percentage cannot exceed 100.',
    END_BEFORE_START: 'The end must be after the start.',
    RANGE_ORDER: 'The start date must be before the end date.',
    RANGE_TOO_LONG: 'The range is limited to one year.',
    MIN_GT_MAX: 'The minimum must be less than or equal to the maximum.',
    MIN_GT_EXTRAS: 'The minimum exceeds the number of options.',
    ONE_DEFAULT_VARIANT: 'Only one variant can be the default.',
    SAME_OPEN_CLOSE: 'Opening and closing times must differ.',
  },
  ar: {
    required: 'هذا الحقل إلزامي.',
    invalid: 'قيمة غير صالحة.',
    tooShort: '{{min}} أحرف على الأقل.',
    tooLong: '{{max}} حرفًا على الأكثر.',
    tooSmall: 'يجب أن تكون القيمة {{min}} على الأقل.',
    tooBig: 'يجب أن تكون القيمة {{max}} على الأكثر.',
    notInteger: 'أدخل عددًا صحيحًا.',
    notNumber: 'أدخل رقمًا.',
    tooFew: 'اختر {{min}} عنصرًا على الأقل.',
    tooMany: 'اختر {{max}} عنصرًا على الأكثر.',
    email: 'البريد الإلكتروني غير صالح.',
    url: 'عنوان الويب غير صالح.',
    date: 'تاريخ غير صالح.',
    option: 'اختر خيارًا من القائمة.',
    PHONE_INVALID: 'رقم الهاتف غير صالح.',
    PASSWORD_LETTER: 'يجب أن تحتوي كلمة المرور على حرف.',
    PASSWORD_DIGIT: 'يجب أن تحتوي كلمة المرور على رقم.',
    TIME_FORMAT: 'الوقت بصيغة HH:mm (24 ساعة).',
    SLUG_FORMAT: 'أحرف لاتينية صغيرة وأرقام وشرطات فقط.',
    PROMO_CODE_FORMAT: 'أحرف لاتينية كبيرة وأرقام وشرطات (من 3 إلى 30).',
    PERCENT_MAX: 'لا يمكن أن تتجاوز النسبة 100.',
    END_BEFORE_START: 'يجب أن تكون النهاية بعد البداية.',
    RANGE_ORDER: 'يجب أن يسبق تاريخ البداية تاريخ النهاية.',
    RANGE_TOO_LONG: 'الفترة محدودة بسنة واحدة.',
    MIN_GT_MAX: 'يجب أن يكون الحد الأدنى أقل من الحد الأقصى أو مساويًا له.',
    MIN_GT_EXTRAS: 'الحد الأدنى يتجاوز عدد الخيارات.',
    ONE_DEFAULT_VARIANT: 'يمكن أن يكون خيار واحد فقط افتراضيًا.',
    SAME_OPEN_CLOSE: 'يجب أن يختلف وقت الفتح عن وقت الإغلاق.',
  },
} as const satisfies Record<ValidationLanguage, Record<string, string>>;

export type ValidationMessageKey = keyof (typeof VALIDATION_MESSAGES)['fr'];

/** English by default: the API never switches and logs stay readable. */
let current: ValidationLanguage = 'en';

/** Switches the language of every validation message (call it when the app language changes). */
export function setValidationLanguage(lang: string): void {
  const short = lang.slice(0, 2);
  current = short === 'fr' || short === 'ar' ? short : 'en';
}
export const getValidationLanguage = () => current;

export function validationMessage(
  key: ValidationMessageKey,
  params: Record<string, string | number> = {},
  lang: ValidationLanguage = current,
): string {
  const template: string = VALIDATION_MESSAGES[lang][key];
  return template.replace(/\{\{(\w+)\}\}/g, (_, name: string) => {
    const value = params[name];
    return typeof value === 'number'
      ? new Intl.NumberFormat(`${lang}-TN`).format(value)
      : (value ?? '');
  });
}

/** Schema-level message, evaluated at validation time in the current language. */
export const say = (key: ValidationMessageKey) => () => validationMessage(key);
export const msg = (key: ValidationMessageKey) => ({ error: say(key) });

const num = (v: unknown) => (typeof v === 'bigint' ? Number(v) : typeof v === 'number' ? v : 0);

/** Zod error map for the built-in checks (used for every schema through `z.config`). */
export const localizedErrorMap: z.core.$ZodErrorMap = (issue) => {
  switch (issue.code) {
    case 'invalid_type':
      if (issue.input === undefined || issue.input === null || issue.input === '')
        return validationMessage('required');
      if (issue.expected === 'int') return validationMessage('notInteger');
      return validationMessage(issue.expected === 'number' ? 'notNumber' : 'invalid');
    case 'too_small': {
      const min = num(issue.minimum);
      if (issue.origin === 'string')
        return validationMessage(min <= 1 ? 'required' : 'tooShort', { min });
      if (issue.origin === 'array' || issue.origin === 'set')
        return validationMessage('tooFew', { min });
      if (issue.origin === 'date') return validationMessage('date');
      return validationMessage('tooSmall', { min });
    }
    case 'too_big': {
      const max = num(issue.maximum);
      if (issue.origin === 'string') return validationMessage('tooLong', { max });
      if (issue.origin === 'array' || issue.origin === 'set')
        return validationMessage('tooMany', { max });
      return validationMessage('tooBig', { max });
    }
    case 'invalid_format':
      if (issue.format === 'email') return validationMessage('email');
      if (issue.format === 'url') return validationMessage('url');
      if (issue.format === 'date' || issue.format === 'datetime') return validationMessage('date');
      return validationMessage('invalid');
    case 'invalid_value':
      return validationMessage('option');
    case 'not_multiple_of':
      return validationMessage('notInteger');
    default:
      return validationMessage('invalid');
  }
};

z.config({ customError: localizedErrorMap });
