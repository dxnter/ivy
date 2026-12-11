import {
  Button,
  DropZone,
  Field,
  FileInput,
  FileList,
  FileRow,
  FileTrigger,
  Form,
  IconButton,
  Image,
  Menu,
  MenuItem,
  Switch,
  useFileQueue,
  useToast,
} from "@dxnter/ui";
import type { ImageStatus } from "@dxnter/ui";
import {
  iconDownload,
  iconEllipsis,
  iconPaperclip,
  iconPencil,
  iconRotateCcw,
  iconTrash2,
  iconUserRound,
} from "@dxnter/ui/icons";
import { color, text } from "@dxnter/ui/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import { useEffect, useRef, useState } from "react";
import type { ComponentProps } from "react";

import { paintPicture, pictureFile, usePicture } from "./art.tsx";
import { Demo, Demos } from "./frame.tsx";
import type { ReviewEntry } from "./frame.tsx";

// Group 2: Image, FileInput, FileTrigger, DropZone and FileList. Every
// picture is drawn on a canvas and every file name is invented.

/** An `<img>` that is drawn late, so the loading state stays on screen. */
function SlowImage({
  delay,
  ...props
}: ComponentProps<"img"> & { delay: number }) {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setReady(true), delay);
    return () => clearTimeout(timer);
  }, [delay]);
  return ready ? <img {...props} alt={props.alt} /> : null;
}

function useTinyPicture(index: number): string | null {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    void paintPicture(index, { width: 16, height: 12 }).then((blob) => {
      const reader = new FileReader();
      reader.onload = () => live && setUrl(String(reader.result));
      reader.readAsDataURL(blob);
    });
    return () => {
      live = false;
    };
  }, [index]);
  return url;
}

function ImageDemo() {
  const bed = usePicture(0);
  const orchard = usePicture(2);
  const orchardWebp = usePicture(2, "image/webp");
  const terrace = usePicture(4);
  const tiny = useTinyPicture(4);
  const [round, setRound] = useState(0);
  const [shown, setShown] = useState("");
  const [log, setLog] = useState<Array<ImageStatus>>([]);
  if (!bed || !orchard || !terrace || !orchardWebp) {
    return null;
  }
  return (
    <Demos min={240}>
      <Demo title="Loaded, outlined, 4 / 3">
        <Image
          src={bed}
          alt="The north bed, two hills under a low sun"
          aspectRatio="4 / 3"
          radius="card"
          outlined
        />
      </Demo>
      <Demo title="Loading: skeleton, blurred, empty">
        <div key={round} {...stylex.props(s.row)}>
          <Image
            src={terrace}
            alt="Terrace planters"
            width={96}
            aspectRatio={1}
            radius="control"
            renderImage={(props) => <SlowImage {...props} delay={1800} />}
            onStatusChange={(status) => setLog((l) => [...l, status])}
          />
          {tiny && (
            <Image
              src={terrace}
              alt="Terrace planters"
              width={96}
              aspectRatio={1}
              radius="control"
              placeholder={tiny}
              renderImage={(props) => <SlowImage {...props} delay={2400} />}
            />
          )}
          <Image
            src={terrace}
            alt="Terrace planters"
            width={96}
            aspectRatio={1}
            radius="control"
            placeholder="empty"
            renderImage={(props) => <SlowImage {...props} delay={3000} />}
          />
        </div>
        <div {...stylex.props(s.row)}>
          <Button
            size="sm"
            variant="secondary"
            icon={iconRotateCcw}
            onClick={() => {
              setLog([]);
              setRound((n) => n + 1);
            }}
          >
            Load again
          </Button>
          <span {...stylex.props(s.small)}>
            First: {log.join(" → ") || "…"}
          </span>
        </div>
      </Demo>
      <Demo title="Failed and missing">
        <div {...stylex.props(s.row)}>
          <Image
            src="/review/missing-photo.jpg"
            alt="Seed trays by the shed"
            width={96}
            aspectRatio={1}
            radius="control"
          />
          <Image
            src={null}
            alt="No photo of this bed yet"
            width={96}
            aspectRatio={1}
            radius="control"
            fallback={<span {...stylex.props(s.small)}>No photo yet</span>}
          />
          <Image
            src={null}
            alt="Ada Lindqvist"
            width={56}
            aspectRatio={1}
            radius="pill"
            fallback={iconUserRound}
          />
        </div>
        <p {...stylex.props(s.small)}>
          A failed picture keeps its name: the frame becomes an image named by
          its alt text.
        </p>
      </Demo>
      <Demo title="Fit: cover and contain">
        <div {...stylex.props(s.row)}>
          <Image
            src={orchard}
            alt="Old orchard"
            width={120}
            height={120}
            radius="control"
          />
          <Image
            src={orchard}
            alt="Old orchard"
            width={120}
            height={120}
            fit="contain"
            radius="control"
            outlined
          />
          <Image
            src={orchard}
            alt="Old orchard"
            width={120}
            height={120}
            position="right"
            radius="control"
          />
        </div>
      </Demo>
      <Demo title="Modern formats first">
        <Image
          src={orchard}
          sources={[{ srcSet: orchardWebp, type: "image/webp" }]}
          alt="Old orchard"
          aspectRatio="16 / 9"
          radius="card"
          onLoad={(event) =>
            setShown(
              event.currentTarget.currentSrc === orchardWebp ? "WebP" : "JPEG",
            )
          }
        />
        <span {...stylex.props(s.small)}>
          The browser chose {shown || "…"} from a picture element.
        </span>
      </Demo>
    </Demos>
  );
}

function FileInputDemo() {
  const toast = useToast();
  const [error, setError] = useState<string | null>(null);
  const [plot, setPlot] = useState<Array<File>>([]);
  useEffect(() => {
    void pictureFile(1, "plot-overview.jpg").then((file) => setPlot([file]));
  }, []);
  return (
    <Demos min={300}>
      <Demo title="Rules, and a file turned away">
        <Field
          label="Soil report"
          description="A PDF, up to 2 MB."
          error={error}
        >
          <FileInput
            accept=".pdf"
            maxSize={2_000_000}
            onValueChange={() => setError(null)}
            onReject={(rejected) => setError(rejected[0]?.message ?? null)}
          />
        </Field>
        <span {...stylex.props(s.small)}>
          Choose a photo to see it turned away with a reason.
        </span>
      </Demo>
      <Demo title="Chosen, several, with an icon">
        {plot.length > 0 && (
          <Field label="Plot photo">
            <FileInput defaultValue={plot} accept="image/*" />
          </Field>
        )}
        <Field label="Planting photos" description="Up to 4 images.">
          <FileInput
            multiple
            accept="image/*"
            maxFiles={4}
            icon={iconPaperclip}
            buttonLabel="Attach"
            placeholder="No photos attached"
          />
        </Field>
      </Demo>
      <Demo title="Sizes and disabled">
        <FileInput size="sm" aria-label="Small" />
        <FileInput size="md" aria-label="Medium" />
        <FileInput size="lg" aria-label="Large" />
        {plot.length > 0 && (
          <Field label="Locked by the season" disabled>
            <FileInput defaultValue={plot} />
          </Field>
        )}
      </Demo>
      <Demo title="In a form: required, submitted">
        <Form
          onSubmit={(event) => {
            event.preventDefault();
            const data = new FormData(event.currentTarget);
            const names = data
              .getAll("photos")
              .map((entry) => (entry instanceof File ? entry.name : ""))
              .filter(Boolean);
            toast.add({
              title: "Submitted",
              description: names.join(", "),
              tone: "success",
            });
          }}
        >
          <Field
            label="Harvest photos"
            name="photos"
            messages={{ valueMissing: "Add at least one photo." }}
          >
            <FileInput multiple accept="image/*" required />
          </Field>
          <div>
            <Button type="submit">Submit</Button>
          </div>
        </Form>
      </Demo>
    </Demos>
  );
}

function DropZoneDemo() {
  const [taken, setTaken] = useState<Array<File>>([]);
  const [paste, setPaste] = useState(false);
  const [single, setSingle] = useState<File | null>(null);
  const [attached, setAttached] = useState<Array<string>>([]);
  return (
    <Demos min={320}>
      <Demo title="Photos: kinds, size and count" wide>
        <DropZone
          accept="image/png,image/jpeg"
          maxSize={5_000_000}
          maxFiles={6}
          held={taken.length}
          camera
          paste={paste}
          onFiles={(accepted) => setTaken((list) => [...list, ...accepted])}
        />
        <div {...stylex.props(s.row)}>
          <Switch
            label="Take pasted files"
            checked={paste}
            onCheckedChange={setPaste}
          />
          {taken.length > 0 && (
            <Button size="sm" variant="ghost" onClick={() => setTaken([])}>
              Clear {taken.length} {taken.length === 1 ? "file" : "files"}
            </Button>
          )}
        </div>
        {taken.length > 0 && (
          <FileList aria-label="Photos taken">
            {taken.map((file, index) => (
              <FileRow
                // A demo list: files arrive in order and leave together.
                // oxlint-disable-next-line react/no-array-index-key -- see above
                key={index}
                file={file}
                onRemove={() =>
                  setTaken((list) => list.filter((_, i) => i !== index))
                }
              />
            ))}
          </FileList>
        )}
      </Demo>
      <Demo title="One file, in a row">
        <DropZone
          size="sm"
          multiple={false}
          accept=".csv,.pdf"
          title="Drag a planting plan here"
          touchTitle="Add a planting plan"
          onFiles={(accepted) => setSingle(accepted[0] ?? single)}
        />
        {single && (
          <FileList aria-label="Plan">
            <FileRow file={single} onRemove={() => setSingle(null)} />
          </FileList>
        )}
      </Demo>
      <Demo title="An error of the app's own, and disabled">
        <DropZone
          size="sm"
          error="The upload service is down. Try again in a few minutes."
          onFiles={() => {}}
        />
        <DropZone
          size="sm"
          disabled
          title="Uploads are paused"
          touchTitle="Uploads are paused"
          onFiles={() => {}}
        />
      </Demo>
      <Demo title="FileTrigger: any control opens the dialog">
        <div {...stylex.props(s.row)}>
          <FileTrigger
            multiple
            onSelect={(accepted) =>
              setAttached(accepted.map((file) => file.name))
            }
          >
            <Button variant="secondary" icon={iconPaperclip}>
              Attach files
            </Button>
          </FileTrigger>
          <FileTrigger
            accept="image/*"
            onSelect={(accepted) =>
              setAttached(accepted.map((file) => file.name))
            }
          >
            <IconButton
              label="Attach a photo"
              icon={iconPaperclip}
              variant="secondary"
            />
          </FileTrigger>
        </div>
        <span {...stylex.props(s.small)}>
          {attached.length > 0 ? attached.join(", ") : "Nothing attached yet."}
        </span>
      </Demo>
    </Demos>
  );
}

const samples = [
  "north-bed-june.jpg",
  "terrace-planters.png",
  "orchard-blossom.jpg",
];

function UploadDemo() {
  const toast = useToast();
  const failNext = useRef(false);
  const [fail, setFail] = useState(false);
  const queue = useFileQueue({
    concurrency: 2,
    upload: (_file, { signal, onProgress }) =>
      new Promise<void>((resolve, reject) => {
        const failing = failNext.current;
        failNext.current = false;
        setFail(false);
        let done = 0;
        // About two seconds for a sample photo, with an unknown start.
        const timer = setInterval(() => {
          done += 0.08 + Math.random() * 0.08;
          if (failing && done > 0.45) {
            clearInterval(timer);
            reject(new Error("The connection dropped. Try again."));
            return;
          }
          if (done >= 1) {
            clearInterval(timer);
            resolve();
            return;
          }
          onProgress(done < 0.12 ? null : done);
        }, 180);
        signal.addEventListener("abort", () => clearInterval(timer));
      }),
  });
  return (
    <Demos min={320}>
      <Demo title="Uploads: progress, cancel, retry" wide>
        <DropZone
          accept="image/*"
          maxSize={10_000_000}
          onFiles={(accepted) => queue.add(accepted)}
          description="Images, up to 10 MB. Each one uploads as it arrives."
        />
        <div {...stylex.props(s.row)}>
          <Button
            size="sm"
            variant="secondary"
            onClick={async () => {
              const files = await Promise.all(
                samples.map((name, i) => pictureFile(i * 2, name)),
              );
              queue.add(files);
            }}
          >
            Add sample photos
          </Button>
          <Switch
            label="Fail the next upload"
            checked={fail}
            onCheckedChange={(on) => {
              failNext.current = on;
              setFail(on);
            }}
          />
          {queue.items.length > 0 && (
            <Button size="sm" variant="ghost" onClick={queue.clear}>
              Clear all
            </Button>
          )}
        </div>
        {queue.items.length > 0 && (
          <FileList aria-label="Uploads" announcement={queue.announcement}>
            {queue.items.map((item) => (
              <FileRow
                key={item.id}
                file={item.file}
                status={item.status}
                progress={item.progress}
                error={item.error}
                onCancel={() => queue.cancel(item.id)}
                onRetry={() => queue.retry(item.id)}
                onRemove={() => queue.remove(item.id)}
                actions={
                  item.status === "done" ? (
                    <IconButton
                      label={`Download ${item.file.name}`}
                      icon={iconDownload}
                      size="sm"
                      onClick={() =>
                        toast.add({ title: `Downloading ${item.file.name}` })
                      }
                    />
                  ) : undefined
                }
              />
            ))}
          </FileList>
        )}
      </Demo>
      <Demo title="Every state" wide>
        <FileList aria-label="Every state">
          <FileRow
            name="seed-order.pdf"
            size={182_000}
            type="application/pdf"
          />
          <FileRow
            name="greenhouse-plan.csv"
            size={42_300}
            type="text/csv"
            status="queued"
            onRemove={() => {}}
          />
          <FileRow
            name="walkthrough.mp4"
            size={48_200_000}
            type="video/mp4"
            status="uploading"
            progress={null}
            onCancel={() => {}}
          />
          <FileRow
            name="soil-test-results-for-the-north-and-east-beds-spring.pdf"
            size={2_400_000}
            type="application/pdf"
            status="uploading"
            progress={0.62}
            onCancel={() => {}}
          />
          <FileRow
            name="compost-log.txt"
            size={3100}
            type="text/plain"
            status="done"
            href="/files/compost-log"
            description="Added by Ada"
            actions={
              <Menu
                trigger={
                  <IconButton
                    label="Actions for compost-log.txt"
                    icon={iconEllipsis}
                    size="sm"
                  />
                }
                align="end"
              >
                <MenuItem icon={iconPencil}>Rename</MenuItem>
                <MenuItem icon={iconTrash2} tone="danger">
                  Delete
                </MenuItem>
              </Menu>
            }
          />
          <FileRow
            name="frost-map.png"
            size={6_800_000}
            type="image/png"
            status="error"
            error="frost-map.png must be smaller than 5 MB"
            onRemove={() => {}}
          />
          <FileRow
            name="harvest-week-31.zip"
            size={12_400_000}
            type="application/zip"
            status="error"
            error="The connection dropped. Try again."
            onRetry={() => {}}
            onRemove={() => {}}
          />
        </FileList>
      </Demo>
    </Demos>
  );
}

export const media: ReadonlyArray<ReviewEntry> = [
  {
    id: "image",
    title: "Image",
    note: "A frame that holds its shape before the picture arrives, a placeholder while it loads, and a named fallback when it fails or is missing. renderImage hands the <img> to a framework's component; sources offer AVIF or WebP first.",
    tryList: [
      "Load again: the three placeholders hold until each picture arrives, then it fades in (not under reduced motion).",
      "A screen reader reads the failed frame by its alt text.",
    ],
    render: () => <ImageDemo />,
  },
  {
    id: "file-input",
    title: "File input",
    note: "A form control the height of an Input. The browser's own file input lies over it, so the label, required, validation and form submission are native.",
    tryList: [
      "Click anywhere on the box, or tab to it and press Space.",
      "Choose a non-PDF in Soil report to see the reason in the field's error.",
      "Submit the form empty, then with photos: a toast lists what was sent.",
      "Remove file clears the choice and puts focus back on the input.",
    ],
    render: () => <FileInputDemo />,
  },
  {
    id: "drop-zone",
    title: "Drop zone and file trigger",
    note: "Drag files anywhere over the page: every zone shows where they can go. Over a zone it says before the drop whether they will be taken. On a phone only the buttons show, with Take photo.",
    tryList: [
      "Drag a PDF over Photos: it turns red with 'PNG or JPG only'. Safari cannot tell kinds until the drop.",
      "Drop several files; the ones turned away are listed and announced.",
      "Turn on pasted files, copy an image and press Cmd+V outside a text field.",
      "Drop a file beside a zone: the page stays put.",
    ],
    phoneHeight: 900,
    render: () => <DropZoneDemo />,
  },
  {
    id: "file-list",
    title: "File list and uploads",
    note: "useFileQueue sends files a few at a time with progress, cancel and retry; FileRow shows each one's state, and the list announces results politely.",
    tryList: [
      "Add sample photos, then cancel one mid-way and retry it.",
      "Turn on Fail the next upload, add a photo, then Retry.",
      "Tab through a row: every button is named for its file.",
    ],
    phoneHeight: 900,
    render: () => <UploadDemo />,
  },
];

const s = stylex.create({
  row: {
    display: "flex",
    flexWrap: "wrap",
    alignItems: "center",
    gap: 12,
  },
  small: {
    fontSize: text.smallSize,
    lineHeight: text.smallLeading,
    color: color.textMuted,
  },
});
