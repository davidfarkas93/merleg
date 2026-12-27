const recoverableCacheErrors = new Set([
  'budget-not-found', 'opening-budget', 'loading-budget', 'storage-lost', 'storage-migration-failed',
]);

// Actual's downloadBudget can attempt to sync after a cached budget failed
// to open. Loading the cached budget explicitly preserves the actual error.
export async function openSyncedBudget(api, runtime, groupId, encryptionPassword, recover) {
  const localBudget = async () => (await runtime.send('get-budgets')).find(file => file.groupId === groupId);
  let cached = await localBudget();
  try {
    if (cached && !cached.encryptKeyId && !encryptionPassword) {
      await api.loadBudget(cached.id);
    } else {
      await api.downloadBudget(groupId, encryptionPassword ? { password: encryptionPassword } : {});
    }
  } catch (error) {
    // When the SDK loses the error during download, the newly downloaded
    // metadata may already be visible. Ask the loader for the error directly.
    if (!error?.code && /(?:is null|reading ['"](?:id|cloudFileId|groupId)['"])/.test(error?.message ?? '')) {
      cached ??= await localBudget();
      if (cached) {
        try {
          await api.loadBudget(cached.id);
        } catch (loadError) {
          if (!recoverableCacheErrors.has(loadError?.code)) throw loadError;
          await recover();
          return;
        }
      } else {
        throw error;
      }
    } else {
      if (!cached || !recoverableCacheErrors.has(error?.code)) throw error;
      await recover();
      return;
    }
  }
  await api.sync();
}

export function budgetConnectionMessage(error, fallback) {
  switch (error?.code) {
    case 'invalid-password': return 'A jelszó nem megfelelő.';
    case 'budget-in-use': return 'A költségvetés egy másik Mérleg-lapon nyitva van. Zárd be azt a lapot, majd próbáld újra.';
    case 'storage-unavailable': return 'A böngésző nem tudja megnyitni a költségvetés helyi adatait. Próbáld meg a szokásos böngészőablakban.';
    case 'out-of-sync-migrations':
    case 'out-of-sync-data': return 'A költségvetés újabb Actual-verzióval készült, mint amit a Mérleg betöltött.';
    case 'token-expired':
    case 'unauthorized': return 'A munkamenet lejárt. Jelentkezz be újra.';
    case 'budget-not-found': return 'A mentett költségvetés már nem található a szerveren. Jelentkezz be újra.';
    case 'cache-recovery-failed': return 'A helyi példányt nem sikerült megnyitni, és az új letöltés is meghiúsult.';
    case 'network-failure': return 'Az Actual szerver nem érhető el. Ellenőrizd a kapcsolatot, és próbáld újra.';
    case 'decrypt-failure':
    case 'missing-key': return error.message || fallback;
    default: return fallback;
  }
}
