const DOMAIN = '@phone.invalid'

// 回傳給 Supabase 用的內部 Email；號碼格式不對回傳 null
export function toEmail(input) {
  const phone = input.replace(/[\s-]/g, '')
  return /^09\d{8}$/.test(phone) ? phone + DOMAIN : null
}

export function toPhone(email) {
  return email?.endsWith(DOMAIN) ? email.slice(0, -DOMAIN.length) : ''
}
