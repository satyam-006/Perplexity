import { createSlice } from "@reduxjs/toolkit";

const noticeSlice = createSlice({
  name: "notice",
  initialState: {
    notices: [],
    noticeSummary: {},
    loading: false,
    error: null,
  },
  reducers: {
    setNotices: (state, action) => {
      state.notices = action.payload;
    },
    setNoticeSummary: (state, action) => {
      state.noticeSummary = action.payload;
    },
    setLoading: (state, action) => {
      state.loading = action.payload;
    },
    setError: (state, action) => {
      state.error = action.payload;
    },
  },
});

export const { setNotices, setNoticeSummary, setLoading, setError } = noticeSlice.actions;
export default noticeSlice.reducer;
