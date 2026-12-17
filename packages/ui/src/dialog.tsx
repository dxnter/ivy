"use client";

import type { Drawer as BaseDrawer } from "@base-ui/react";
import { Dialog as BaseDialog } from "@base-ui/react";
import * as stylex from "@stylexjs/stylex";
import type { ComponentProps, ReactElement, ReactNode } from "react";

import { IconButton } from "./button.tsx";
import { useKeepClear } from "./clearance.ts";
import { iconX } from "./icon-set.ts";
import { useNarrow } from "./narrow.ts";
import { CloseOverMedia, mediaClose, OverlayMedia } from "./overlay-media.tsx";
import { dialogWidth, overlay } from "./overlay.ts";
import { offstage } from "./popup.ts";
import { Sheet } from "./sheet.tsx";
import { PortalContainer, usePortalContainer } from "./theme-scope.tsx";
import { OutsideToolbar } from "./toolbar.tsx";

type RootProps = ComponentProps<typeof BaseDialog.Root>;
type PopupProps = ComponentProps<typeof BaseDialog.Popup>;

/**
 * Why a dialog opened or closed. On a phone the dialog is a sheet, which
 * can also close by a swipe.
 */
export type DialogChangeDetails =
  | BaseDialog.Root.ChangeEventDetails
  | BaseDrawer.Root.ChangeEventDetails;

export interface DialogProps extends Pick<
  RootProps,
  "open" | "defaultOpen" | "onOpenChangeComplete" | "modal" | "actionsRef"
> {
  /** Called when the dialog opens or closes, with why. */
  onOpenChange?: (open: boolean, details: DialogChangeDetails) => void;
  /** The element that opens the dialog, usually a Button. */
  trigger?: ReactElement;
  /**
   * An image or video across the top, above the title, such as a backdrop
   * over a record's details. An `<img>` or `<video>` is cropped to fill it;
   * give it empty `alt` when the title already says what it shows. The
   * close button sits over it.
   */
  media?: ReactNode;
  /**
   * The media's width over its height.
   * @default 16 / 9
   */
  mediaRatio?: number;
  /** Names the dialog. Required: a dialog without a name is announced as nothing. */
  title: ReactNode;
  /** One or two sentences under the title, read when the dialog opens. */
  description?: ReactNode;
  /** The buttons at the bottom. Wrap one in `DialogClose` to close on click. */
  footer?: ReactNode;
  /**
   * Width: 400px, 520px or 720px, always 16px clear of the screen's edge.
   * @default "md"
   */
  size?: "sm" | "md" | "lg";
  /**
   * Closes on a click outside. Escape always closes.
   * @default true
   */
  dismissible?: boolean;
  /**
   * Shows the close button in the corner.
   * @default true
   */
  closeButton?: boolean;
  /** Where focus goes on open. Defaults to the first focusable element. */
  initialFocus?: PopupProps["initialFocus"];
  /** Where focus goes on close. Defaults to the trigger. */
  finalFocus?: PopupProps["finalFocus"];
  /**
   * Opens inside this element and covers it, instead of the screen: a video
   * player's own dialog, which must render inside the player to be seen in
   * fullscreen. The element must be positioned; a fullscreen element is.
   * Popups opened inside the dialog render there too. While a ref is not
   * yet set (null), the dialog waits for it. Inside a container the dialog
   * holds focus but leaves the page scrolling, so `modal` defaults to
   * `"trap-focus"`.
   */
  container?: HTMLElement | null;
  xstyle?: stylex.StyleXStyles;
  children?: ReactNode;
}

/**
 * A window over the page for a short task: focus moves inside, the page
 * behind is inert, and closing returns focus to where it was. Dialogs can
 * open other dialogs; the one behind steps back. On a screen under 640px
 * wide it comes up from the bottom as a sheet and is dragged down to close,
 * as a phone's own sheets are; a confirmation that must stay centered is an
 * AlertDialog.
 */
export function Dialog({
  trigger,
  media,
  mediaRatio = 16 / 9,
  title,
  description,
  footer,
  size = "md",
  dismissible = true,
  closeButton = true,
  initialFocus,
  finalFocus,
  container: own,
  xstyle,
  children,
  modal = own === undefined ? true : "trap-focus",
  ...root
}: DialogProps) {
  const narrow = useNarrow();
  const contained = own !== undefined;
  const inherited = usePortalContainer();
  const container = contained ? own : inherited;
  const { popupRef, footerRef } = useKeepClear("centered");
  if (narrow) {
    return (
      <Sheet
        {...root}
        side="bottom"
        modal={modal}
        title={title}
        dismissible={dismissible}
        closeButton={closeButton}
        mediaRatio={mediaRatio}
        {...(trigger === undefined ? {} : { trigger })}
        {...(media === undefined ? {} : { media })}
        {...(description === undefined ? {} : { description })}
        {...(footer === undefined ? {} : { footer })}
        {...(initialFocus === undefined ? {} : { initialFocus })}
        {...(finalFocus === undefined ? {} : { finalFocus })}
        {...(own === undefined ? {} : { container: own })}
        {...(xstyle === undefined ? {} : { xstyle })}
      >
        {children}
      </Sheet>
    );
  }
  const look = (state: BaseDialog.Popup.State) =>
    stylex.props(
      overlay.dialog,
      contained && overlay.dialogContained,
      dialogWidth[size],
      state.nestedDialogOpen && overlay.dialogBehind,
      offstage(state.transitionStatus) && overlay.dialogHidden,
      xstyle,
    );
  return (
    <BaseDialog.Root
      {...root}
      modal={modal}
      disablePointerDismissal={!dismissible}
    >
      {trigger !== undefined && <BaseDialog.Trigger render={trigger} />}
      {/* Popups opened inside render where the dialog does. */}
      <OutsideToolbar>
        <PortalContainer container={container ?? null}>
          <BaseDialog.Portal {...(contained || container ? { container } : {})}>
            <BaseDialog.Backdrop
              className={(state) =>
                stylex.props(
                  overlay.backdrop,
                  contained && overlay.contained,
                  offstage(state.transitionStatus) && overlay.backdropHidden,
                ).className
              }
            />
            <BaseDialog.Popup
              ref={popupRef}
              {...(initialFocus === undefined ? {} : { initialFocus })}
              {...(finalFocus === undefined ? {} : { finalFocus })}
              className={(state) => look(state).className}
              style={(state) => look(state).style}
            >
              {media != null && (
                <OverlayMedia media={media} ratio={mediaRatio} />
              )}
              <div
                {...stylex.props(
                  overlay.header,
                  closeButton && media == null && overlay.headerWithClose,
                )}
              >
                <div {...stylex.props(overlay.heading)}>
                  <BaseDialog.Title {...stylex.props(overlay.title)}>
                    {title}
                  </BaseDialog.Title>
                  {description != null && (
                    <BaseDialog.Description
                      {...stylex.props(overlay.description)}
                    >
                      {description}
                    </BaseDialog.Description>
                  )}
                </div>
              </div>
              {children != null && (
                <div {...stylex.props(overlay.body)}>{children}</div>
              )}
              {footer != null && (
                <div
                  ref={footerRef}
                  {...stylex.props(
                    overlay.footer,
                    children == null && overlay.footerAlone,
                  )}
                >
                  {footer}
                </div>
              )}
              {closeButton &&
                (media == null ? (
                  <BaseDialog.Close
                    render={
                      <IconButton
                        label="Close"
                        size="sm"
                        xstyle={overlay.close}
                        icon={iconX}
                      />
                    }
                  />
                ) : (
                  <CloseOverMedia>
                    <BaseDialog.Close
                      render={
                        <IconButton
                          label="Close"
                          size="sm"
                          xstyle={mediaClose.button}
                          icon={iconX}
                        />
                      }
                    />
                  </CloseOverMedia>
                ))}
            </BaseDialog.Popup>
          </BaseDialog.Portal>
        </PortalContainer>
      </OutsideToolbar>
    </BaseDialog.Root>
  );
}

export interface DialogCloseProps {
  /** The one element that closes the dialog, usually a Button. */
  children: ReactElement;
}

/** Closes the dialog it is inside when its child is clicked. */
export function DialogClose({ children }: DialogCloseProps) {
  return <BaseDialog.Close render={children} />;
}
