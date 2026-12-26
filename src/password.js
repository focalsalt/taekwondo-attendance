// 只允許可見英數符號（不含空白）8–72 字；前端與 API 共用
export const isValidPassword = (value) => typeof value === 'string' && /^[\x21-\x7E]{8,72}$/.test(value)
export const PASSWORD_HINT = '密碼須為 8–72 個英文、數字或符號'
