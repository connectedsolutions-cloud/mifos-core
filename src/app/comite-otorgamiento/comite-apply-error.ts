export interface ComiteApiError {
  defaultUserMessage?: string;
  developerMessage?: string;
  userMessageGlobalisationCode?: string;
  args?: Array<{ value?: string }>;
}

export interface ComiteApiErrorBody {
  defaultUserMessage?: string;
  developerMessage?: string;
  errors?: ComiteApiError[];
}

const FALLBACK =
  'Approvals were not applied. Nothing in this session was saved. Check each loan and apply approvals again.';

export function comiteApplyErrorText(
  errorBody: ComiteApiErrorBody | null | undefined,
  translate: (key: string, params?: object) => string = (key) => key
): string {
  const errors = Array.isArray(errorBody?.errors) ? errorBody.errors : [];
  const lines = errors.map((error) => translateComiteError(error, translate)).filter((line) => !!line);
  if (lines.length) {
    return lines.join('\n\n');
  }
  return errorBody?.defaultUserMessage || errorBody?.developerMessage || FALLBACK;
}

function translateComiteError(error: ComiteApiError, translate: (key: string, params?: object) => string): string {
  const code = error?.userMessageGlobalisationCode;
  if (!code) {
    return error?.defaultUserMessage || error?.developerMessage || '';
  }
  const values = (error.args || []).map((arg) => arg?.value);
  if (code === 'error.msg.sesion.comite.apply.loan.not.waiting') {
    const statusCode = values[1];
    const translatedStatus = statusCode ? translate(statusCode) : '';
    const statusLabel = translatedStatus && translatedStatus !== statusCode ? translatedStatus : values[2];
    const translated = translate(code, {
      params: [
        { value: values[0] },
        { value: statusLabel }]
    });
    if (translated && translated !== code) {
      return translated;
    }
  }
  const translated = translate(code, {
    params: (error.args || []).map((arg) => ({ value: arg?.value }))
  });
  if (translated && translated !== code) {
    return translated;
  }
  return error?.defaultUserMessage || error?.developerMessage || '';
}
