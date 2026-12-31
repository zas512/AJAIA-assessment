import StarterKit from "@tiptap/starter-kit";

export const extensions = [
  StarterKit.configure({
    link: false,
    heading: { levels: [1, 2, 3] },
  }),
];
