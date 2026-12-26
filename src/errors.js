export function loginMessage(error) {
  if (error.code === 'invalid_credentials') return '帳號或密碼錯誤'
  if (error.name === 'AuthRetryableFetchError') return '連線失敗，請稍後再試'
  return '登入失敗，請稍後再試'
}

export function passwordMessage(error) {
  if (error.code === 'current_password_invalid') return '目前密碼錯誤'
  if (error.code === 'same_password') return '新密碼不能和目前密碼相同'
  if (error.code === 'weak_password') return '密碼強度不足'
  if (error.code === 'reauthentication_needed') return '請登出後重新登入，再改密碼'
  if (error.name === 'AuthRetryableFetchError') return '連線失敗，請稍後再試'
  return '更改失敗，請稍後再試'
}

// 只在帳號停權或不存在時主動登出。其他 401/403（例如裝置時鐘慢造成的 bad_jwt）保留，讓函式庫更新 token；
// session 被撤銷時 auth-js 的 getUser() 會自己清掉
export function isAuthRejected(error) {
  return error?.code === 'user_banned' || error?.code === 'user_not_found'
}
