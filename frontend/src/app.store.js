import {configureStore} from "@reduxjs/toolkit";
import authReducer from "./features/auth/auth.slice"
import chatReducer from "./features/chat/chat.slice"
import noticeReducer from "./features/notice/notice.slice"

export const store = configureStore({
    reducer: {
        auth: authReducer,
        chat: chatReducer,
        notice: noticeReducer,
    },
});