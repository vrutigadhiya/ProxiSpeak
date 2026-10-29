const API_URL = "http:///api/users";

export async function getUsers() {
  const token = localStorage.getItem("proxispeak_token");

  if (!token) {
    throw new Error("Please sign in first.");
  }

  const response = await fetch(API_URL, {
    method: "GET",
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(data.message || "Failed to fetch users.");
  }

  return data;
}
