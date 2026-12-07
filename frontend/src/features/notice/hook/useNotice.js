import { uploadNotice } from "../services/notice.api";
import { useDispatch } from "react-redux";
import { setNotices, setLoading, setError } from "../notice.slice";

export const useNotice = () => {
  const dispatch = useDispatch();

  async function handleUploadNotice(file) {
    try {
      dispatch(setLoading(true));
      const response = await uploadNotice(file);
      dispatch(setNotices(response));
    } catch (error) {
      dispatch(
        setError(
          error?.response?.data?.message ||
            error?.message ||
            "Unable to upload this notice.",
        ),
      );
    } finally {
      dispatch(setLoading(false));
    }
  }

  return {
    handleUploadNotice,
  };
};
