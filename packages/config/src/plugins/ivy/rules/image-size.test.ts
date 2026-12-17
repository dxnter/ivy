import { RuleTester } from "oxlint/plugins-dev";

import { imageSize } from "./image-size.ts";

const jsx = { languageOptions: { parserOptions: { lang: "tsx" } } } as const;
const ui = 'import { Image } from "@dxnter/ui";\n';

new RuleTester().run("image-size", imageSize, {
  valid: [
    `${ui}const view = <Image src="/a.jpg" alt="" aspectRatio="4 / 3" />;`,
    `${ui}const view = <Image src="/a.jpg" alt="" width={64} height={64} />;`,
    `${ui}const view = <Image {...photo} />;`,
    `${ui}const view = <CardMedia><Image src="/a.jpg" alt="" /></CardMedia>;`,
    `${ui}const view = <OverlayMedia ratio={2} media={<Image src="/a.jpg" alt="" />} />;`,
    // Another component named Image, not Ivy's.
    'import { Image } from "./image.tsx";\nconst view = <Image src="/a.jpg" alt="" />;',
    'const view = <img src="/a.jpg" alt="" width={640} height={480} />;',
    "const view = <img {...props} />;",
    // A StyleX style of this file that gives it a size.
    'const view = <img src="/a.jpg" alt="" {...stylex.props(s.fill)} />;\nconst s = stylex.create({ fill: { width: "100%", height: "100%" } });',
    'const view = <img src="/a.jpg" alt="" width={64} {...stylex.props(s.base, wide && s.ratio(2))} />;\nconst s = stylex.create({ base: {}, ratio: (r) => ({ aspectRatio: r }) });',
    'const view = <OverlayMedia ratio={16 / 9} media={<img src="/a.jpg" alt="" />} />;',
    'const view = <Sheet title="Walk" media={<img src="/a.jpg" alt="" />} />;',
    `${ui}const view = <Image src="/a.jpg" alt="" aspectRatio={1} renderImage={(props) => <img {...props} />} />;`,
    `${ui}const view = <Image src="/a.jpg" alt="" height={200} renderImage={({ src, alt }) => <img src={src} alt={alt} />} />;`,
  ].map((code) => ({ ...jsx, code })),
  invalid: [
    {
      code: `${ui}const view = <Image src="/a.jpg" alt="A lake at dawn" />;`,
      errors: [{ messageId: "image" }],
    },
    {
      code: `${ui}const view = <Image src="/a.jpg" alt="" width={320} />;`,
      errors: [{ messageId: "image" }],
    },
    {
      code: 'import { Image as Picture } from "@dxnter/ui";\nconst view = <Card><Picture src="/a.jpg" alt="" /></Card>;',
      errors: [{ messageId: "image" }],
    },
    {
      code: 'const view = <img src="/a.jpg" alt="" />;',
      errors: [{ messageId: "img", data: { missing: "width or height" } }],
    },
    {
      code: 'const view = <img src="/a.jpg" alt="" width={640} />;',
      errors: [{ messageId: "img", data: { missing: "height" } }],
    },
    // A class name and a style do not size the picture before it arrives.
    {
      code: 'const view = <img src="/a.jpg" alt="" {...stylex.props(s.photo)} />;\nconst s = stylex.create({ photo: { width: "100%", objectFit: "cover" } });',
      errors: [{ messageId: "img", data: { missing: "width or height" } }],
    },
    {
      code: 'const view = <div media={<img src="/a.jpg" alt="" />} />;',
      errors: [{ messageId: "img", data: { missing: "width or height" } }],
    },
    {
      code: 'const view = <div><img src="/a.jpg" alt="" height={40} /></div>;',
      errors: [{ messageId: "img", data: { missing: "width" } }],
    },
  ].map((test) => ({ ...jsx, ...test })),
});
