"use client";

import { useId, useState } from "react";
import {
  Alert,
  Button,
  Card,
  CardBody,
  Heading,
  Input,
  Label,
} from "@wizeworks/silicaui-react";
import { zipServed } from "@tendline/contracts";

/**
 * WEB-12: "Do we come to you?". The check runs here in the browser against the
 * agency's list, so the ZIP code the visitor types is never sent anywhere.
 */
export function ZipCheck({
  zips,
  words,
}: {
  zips: string[];
  words: {
    title: string;
    body: string;
    label: string;
    check: string;
    yes: string;
    no: string;
    invalid: string;
  };
}) {
  const id = useId();
  const [zip, setZip] = useState("");
  const [result, setResult] = useState<"yes" | "no" | "invalid" | null>(null);
  return (
    <Card>
      <CardBody className="gap-4 sm:p-8">
        <Heading level={3} size={3}>
          {words.title}
        </Heading>
        <p className="text-secondary">{words.body}</p>
        <form
          className="flex flex-wrap items-end gap-2.5"
          onSubmit={(e) => {
            e.preventDefault();
            setResult(
              !/^\d{5}$/.test(zip)
                ? "invalid"
                : zipServed(zips, zip)
                  ? "yes"
                  : "no",
            );
          }}
        >
          <span className="flex flex-[1_1_10rem] flex-col gap-1.5">
            <Label htmlFor={id}>{words.label}</Label>
            <Input
              id={id}
              inputMode="numeric"
              autoComplete="postal-code"
              maxLength={5}
              value={zip}
              onChange={(e) => {
                setZip(e.target.value.replace(/\D/g, "").slice(0, 5));
                setResult(null);
              }}
              className="font-mono text-lg"
            />
          </span>
          <Button type="submit" color="primary">
            {words.check}
          </Button>
        </form>
        <div role="status" aria-live="polite">
          {result === "yes" && (
            <Alert color="success" variant="soft">
              {words.yes}
            </Alert>
          )}
          {result === "no" && (
            <Alert color="neutral" variant="soft">
              {words.no}
            </Alert>
          )}
          {result === "invalid" && (
            <Alert color="warning" variant="soft">
              {words.invalid}
            </Alert>
          )}
        </div>
      </CardBody>
    </Card>
  );
}
