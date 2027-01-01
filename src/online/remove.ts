// Deleting an account. The photos go first, because afterwards nobody may delete them.
// If it fails part way, the person is told that some photos may already be gone ("half_deleted", words.ts).
export async function removeWithPhotos(list: () => Promise<string[]>, remove: (names: string[]) => Promise<void>, drop: () => Promise<void>) {
  let started = false;
  try {
    for (let left = 50; left; left--) {
      const found = await list();
      if (!found.length) break;
      started = true; // a removal that fails may still have taken some
      await remove(found);
    }
    await drop();
  } catch (e) {
    throw started ? new Error("half_deleted") : e;
  }
}
