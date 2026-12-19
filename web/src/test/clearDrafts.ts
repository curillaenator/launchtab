/** Черновики лежат в общей для файла тестов IndexedDB и попали бы в следующий тест. */
export async function clearDrafts() {
  const request = indexedDB.open('launchtab');
  await new Promise((resolve) => (request.onsuccess = resolve));
  if (request.result.objectStoreNames.contains('drafts')) {
    const transaction = request.result.transaction('drafts', 'readwrite');
    transaction.objectStore('drafts').clear();
    await new Promise((resolve) => (transaction.oncomplete = resolve));
  }
  request.result.close();
}
