import type { VideoConfig } from "@/types/config";

// 视频页面配置
export const videoConfig: VideoConfig = {
	title: "视频",
	description: "记录与分享一些喜欢的视频片段",
	// 视频列表
	videos: [
		{
			id: "kthn-op",
			title: "kthn_OP",
			date: "2026-12-16",
			tags: ["OP", "字幕"],
			type: "mp4",
			src: "/videos/kthn_OP.mp4",
		},
		{
			id: "kthn-an-call-belle-op",
			title: "kthnAnCallBelle_OP",
			date: "2026-12-12",
			tags: ["OP", "字幕"],
			type: "mp4",
			src: "/videos/kthnAnCallBelle_OP.mp4",
		},
		{
			id: "p1-1d0a1e",
			title: "【P1】1d0a1e",
			date: "2026-12-13",
			tags: ["字幕"],
			type: "mp4",
			src: "/videos/p1-1d0a1e.mp4",
		},
		{
			id: "p1-lyrical-magic-nanoha",
			title:
				"【P1】リリカル・マジック～素敵な魔法～／高町なのは（北都南）_星翼字幕版",
			date: "2026-12-13",
			tags: ["字幕"],
			type: "mp4",
			src: "/videos/p1-lyrical-magic-nanoha.mp4",
		},
		{
			id: "p3-koino-uta",
			title: "【P3】恋之歌纯享版_校轴字幕版",
			date: "2026-12-13",
			tags: ["字幕"],
			type: "mp4",
			src: "/videos/p3-koino-uta.mp4",
		},
		{
			id: "p4-18",
			title: "【P4】18纯享版_校轴字幕版",
			date: "2026-12-13",
			tags: ["字幕"],
			type: "mp4",
			src: "/videos/p4-18.mp4",
		},
	],
};
