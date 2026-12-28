// Someone who picked both products on blackspace.ai: Orbit's setup comes after
// this one. The cookie is set by /auth/start.
export const wantsOrbitNext = () => /(?:^|; )ff-then=orbit/.test(document.cookie);
export const clearThen = () => {
  document.cookie = "ff-then=; path=/; max-age=0";
};
