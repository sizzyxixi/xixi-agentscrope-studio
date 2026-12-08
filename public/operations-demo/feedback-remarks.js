// Frontend demo only: keep remarks locally, regardless of the signed-in account.
(() => {
  const storageKey = 'moonclaw-feedback-remarks-v1';
  let values = {};
  try {
    const value = JSON.parse(localStorage.getItem(storageKey) || '{}');
    if (value && typeof value === 'object' && !Array.isArray(value)) values = value;
  } catch { /* Storage is optional for the demo. */ }

  window.operationFeedbackRemarks = {
    get(identity) {
      const item = Object.hasOwn(values, identity) ? values[identity] : null;
      return item && typeof item.remark === 'string' ? { ...item } : { feedback_id: identity, remark: '', updated_at: null };
    },
    update(identity, remark) {
      if (typeof remark !== 'string' || remark.length > 2000) throw new Error('备注最多填写2000字。');
      const item = { feedback_id: identity, remark: remark.trim(), updated_at: new Date().toISOString() };
      values[identity] = item;
      try { localStorage.setItem(storageKey, JSON.stringify(values)); }
      catch { /* Continue with in-memory remarks when storage is unavailable. */ }
      return { ...item };
    },
  };
})();
