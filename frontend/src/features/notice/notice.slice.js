import { createSlice } from "@reduxjs/toolkit";

const noticeSlice = createSlice({
  name: "notice",
  initialState: {
    notices: [],
    loading: false,
    error: null,
  },
  reducers: {
    setNotices: (state, action) => {
      state.notices = action.payload;
    },
    setLoading: (state, action) => {
      state.loading = action.payload;
    },
    setError: (state, action) => {
      state.error = action.payload;
    },
  },
});

export const { setNotices, setLoading, setError } = noticeSlice.actions;
export default noticeSlice.reducer;
