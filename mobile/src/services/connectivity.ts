import NetInfo from '@react-native-community/netinfo';

/** Verifica no momento da chamada se há conexão com a internet. */
export async function isOnline(): Promise<boolean> {
  const state = await NetInfo.fetch();
  return state.isConnected !== false && state.isInternetReachable !== false;
}

export function subscribeToConnectivity(listener: (online: boolean) => void): () => void {
  return NetInfo.addEventListener((state) => {
    listener(state.isConnected !== false && state.isInternetReachable !== false);
  });
}
