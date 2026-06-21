export type RefreshRequestMessageData = {
  type: 'mockkit:refresh-request'
  reason: 'popstate'
}

export function isRefreshRequestMessageData(data: unknown): data is RefreshRequestMessageData {
  if (!data || typeof data !== 'object') {
    return false
  }

  const type = Reflect.get(data, 'type')
  const reason = Reflect.get(data, 'reason')
  return type === 'mockkit:refresh-request' && reason === 'popstate'
}
