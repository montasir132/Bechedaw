"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { Menu, type MenuRootActions } from "@base-ui/react/menu";
import { AnimatePresence, motion, type Variants } from "motion/react";
import { ChevronDown } from "lucide-react";
import NavAvatar from "./NavAvatar";
import {
  accountItemClass,
  getAccountMenu,
  logoutItemClass,
  toNavIdentity,
  type AccountLinkItem,
  type AccountLogoutItem,
  type NavUser,
} from "./nav-links";
import { useSignOut } from "./useSignOut";

const menuContainer: Variants = {
  // Origin-aware: the popup sits below-right of the avatar trigger and
  // scales out from that top-right corner (see transformOrigin below).
  hidden: { opacity: 0, y: -4, scale: 0.96 },
  show: {
    opacity: 1,
    y: 0,
    scale: 1,
    transition: { staggerChildren: 0.04, delayChildren: 0.05 },
  },
  exit: { opacity: 0, y: -4, scale: 0.98, transition: { duration: 0.15 } },
};

const menuItem: Variants = {
  hidden: { opacity: 0, y: -4 },
  show: { opacity: 1, y: 0 },
  exit: { opacity: 0 },
};

interface UserDropdownProps {
  user: NavUser;
}

export default function UserDropdown({ user }: UserDropdownProps) {
  const [open, setOpen] = useState(false);
  const actionsRef = useRef<MenuRootActions>(null);
  const router = useRouter();
  const { signOut, pending } = useSignOut();
  // Single shared helper — identical to the mobile drawer's menu.
  const menu = getAccountMenu(toNavIdentity(user));
  const linkItems = menu.filter((item): item is AccountLinkItem => item.kind === "link");
  const logout = menu.find((item): item is AccountLogoutItem => item.kind === "logout");

  const navigate = (href: string) => {
    setOpen(false);
    router.push(href);
  };

  return (
    <Menu.Root
      open={open}
      onOpenChange={(nextOpen, eventDetails) => {
        if (!nextOpen) {
          // Keep the popup mounted so Motion can play the exit animation;
          // the closing phase ends in AnimatePresence's onExitComplete.
          eventDetails.preventUnmountOnClose();
        }
        setOpen(nextOpen);
      }}
      actionsRef={actionsRef}
    >
      <Menu.Trigger
        render={
          <motion.button
            type="button"
            aria-label={`Account menu for ${user.name}`}
            whileTap={{ scale: 0.97 }}
            className="flex items-center gap-1.5 rounded-full border border-primary bg-card py-1 pl-1 pr-2 text-sm font-medium text-foreground outline-none transition-colors hover:bg-pink-light focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          />
        }
      >
        <NavAvatar user={user} />
        <motion.span
          animate={{ rotate: open ? 180 : 0 }}
          transition={{ duration: 0.2 }}
          className="inline-flex text-muted-foreground"
        >
          <ChevronDown className="size-4" aria-hidden="true" />
        </motion.span>
      </Menu.Trigger>

      <AnimatePresence onExitComplete={() => actionsRef.current?.unmount()}>
        {open && (
          <Menu.Portal key="user-menu">
            <Menu.Positioner side="bottom" align="end" sideOffset={8} className="z-50">
              <Menu.Popup
                render={
                  <motion.div
                    variants={menuContainer}
                    initial="hidden"
                    animate="show"
                    exit="exit"
                    style={{ transformOrigin: "top right" }}
                    className="min-w-56 rounded-xl border border-border bg-card p-1 shadow-lg"
                  />
                }
              >
                {linkItems.map((item) => (
                  <Menu.Item
                    key={item.href}
                    render={
                      <motion.div
                        variants={menuItem}
                        className={accountItemClass}
                        onClick={() => navigate(item.href)}
                      />
                    }
                  >
                    <item.icon className="size-4" aria-hidden="true" />
                    {item.label}
                  </Menu.Item>
                ))}

                <Menu.Separator
                  render={<motion.div variants={menuItem} className="mx-2 my-1 h-px bg-border" />}
                />

                {logout && (
                  <Menu.Item
                    disabled={pending}
                    render={
                      <motion.div
                        variants={menuItem}
                        className={logoutItemClass}
                        onClick={() => void signOut()}
                      />
                    }
                  >
                    <logout.icon className="size-4" aria-hidden="true" />
                    {logout.label}
                  </Menu.Item>
                )}
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        )}
      </AnimatePresence>
    </Menu.Root>
  );
}
