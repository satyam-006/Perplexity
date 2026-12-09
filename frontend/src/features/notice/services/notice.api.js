import axios from "axios";

const apiInstance = axios.create({
  baseURL: "http://localhost:3000",
  withCredentials: true,
});

export const uploadNotice = async (file) => {
  console.log(file)
  const formData = new FormData();
  formData.append("notice", file);
  const response = await apiInstance.post("/api/notices/upload", formData);
  return response.data;
};

export const getNotices = async () => {
  const response = await apiInstance.get("/api/notices/");
  return response.data;
}

export const getSummary = async (noticeId) => {
  const response = await apiInstance.get(`/api/notices/${noticeId}`);
  return response.data;
}


export const deleteNotice = async (noticeId) => {
  const response = await apiInstance.delete(`/api/notices/${noticeId}`);
  return response.data;
}