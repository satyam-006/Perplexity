import {
  deleteNotice,
  getNotices,
  getSummary,
  uploadNotice,
} from "../services/notice.api";
import { useDispatch } from "react-redux";
import {
  setNotices,
  setLoading,
  setError,
  setNoticeSummary,
} from "../notice.slice";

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

  async function handleGetNotices() {
    try {
      dispatch(setLoading(true));
      const response = await getNotices();
      dispatch(setNotices(response));
    } catch (error) {
      dispatch(
        setError(
          error?.response?.data?.message ||
            error?.message ||
            "Unable to get notices.",
        ),
      );
    } finally {
      dispatch(setLoading(false));
    }
  }

  async function handleGetSummary(noticeId) {
    dispatch(setError(null));
    try {
      dispatch(setLoading(true));
      const response = await getSummary(noticeId);
      dispatch(setNoticeSummary(response));
    } catch (error) {
      dispatch(
        setError(
          error?.response?.data?.message ||
            error?.message ||
            "Unable to get notice summary.",
        ),
      );
    } finally {
      dispatch(setLoading(false));
    }
  }

  async function handleDeleteNotice(noticeId) {
    try {
      dispatch(setLoading(true));
      await deleteNotice(noticeId);
      dispatch(setError(null));
      await handleGetNotices();
      return true;
    } catch (error) {
      dispatch(
        setError(
          error?.response?.data?.message ||
            error?.message ||
            "Unable to delete this notice.",
        ),
      );
      return false;
    } finally {
      dispatch(setLoading(false));
    }
  }

  return {
    handleUploadNotice,
    handleGetNotices,
    handleGetSummary,
    handleDeleteNotice,
  };
};
