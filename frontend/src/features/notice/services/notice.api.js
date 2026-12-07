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