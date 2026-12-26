import { useEffect } from 'react'
import { supabase } from './supabase.js'

// 進畫面、該表有任何變更、訂閱成功（含重連）、回到前景時都重新讀取。load 要用 useCallback 固定
export function useLive(table, load) {
  useEffect(() => {
    // 名稱要唯一：同名 channel 會拿到上一個還沒移除完的訂閱
    const channel = supabase
      .channel(`${table}-${crypto.randomUUID()}`)
      .on('postgres_changes', { event: '*', schema: 'public', table }, load)
      .subscribe((status) => status === 'SUBSCRIBED' && load())
    const onVisible = () => document.visibilityState === 'visible' && load()
    document.addEventListener('visibilitychange', onVisible)
    load()
    return () => {
      document.removeEventListener('visibilitychange', onVisible)
      supabase.removeChannel(channel)
    }
  }, [table, load])
}
