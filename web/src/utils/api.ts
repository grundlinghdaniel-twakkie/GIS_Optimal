export const API_URL = import.meta.env.VITE_API_URL || "";

export const deleteCow = async (
  cowId: string,
  token: string,
): Promise<boolean> => {
  const res = await fetch(`${API_URL}/api/cows/${cowId}`, {
    method: "DELETE",
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) {
    const err = await res.json();
    throw new Error(err.error || "Failed to delete cow.");
  }
  return true;
};
