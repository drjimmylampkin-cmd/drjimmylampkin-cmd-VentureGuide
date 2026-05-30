/**
 * @vitest-environment jsdom
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  buildWizardNavEvent,
  buildWizardSaveEvent,
  trackWizardNav,
  trackWizardPartnerClick,
  trackWizardSave,
  WIZARD_SOURCE,
} from "../client/src/lib/wizard-tracking";

describe("wizard tracking payloads", () => {
  it("builds a wizard_next nav event with from/to step metadata", () => {
    const event = buildWizardNavEvent("wizard_next", 3, 4, {
      state: "Texas",
      naicsCode: "541611",
    });
    expect(event.actionType).toBe("wizard_next");
    expect(event.targetType).toBe("wizard");
    expect(event.targetId).toBe("3");
    expect(event.source).toBe(WIZARD_SOURCE);
    expect(event.placement).toBe("wizard_step_3");
    expect(event.metadata).toMatchObject({
      fromStep: 3,
      toStep: 4,
      state: "Texas",
      naicsCode: "541611",
    });
  });

  it("drops empty/null context fields from metadata", () => {
    const event = buildWizardNavEvent("wizard_back", 2, 1, {
      state: null,
      addressType: "",
      naicsCode: undefined,
    });
    expect(event.metadata).toEqual({ fromStep: 2, toStep: 1 });
  });

  it("builds a wizard_save event carrying the completed flag", () => {
    const event = buildWizardSaveEvent(10, true, { bankSelected: "mercury" });
    expect(event.actionType).toBe("wizard_save");
    expect(event.targetId).toBe("10");
    expect(event.metadata).toMatchObject({
      step: 10,
      completed: true,
      bankSelected: "mercury",
    });
  });
});

describe("wizard tracking emitters", () => {
  beforeEach(() => {
    vi.unstubAllGlobals();
    window.localStorage.clear();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  function stubFetch() {
    const fetchMock = vi.fn(async () => ({ ok: true, status: 201 }) as Response);
    vi.stubGlobal("fetch", fetchMock);
    return fetchMock;
  }

  function lastBody(fetchMock: ReturnType<typeof stubFetch>) {
    const init = fetchMock.mock.calls.at(-1)?.[1] as RequestInit;
    return JSON.parse(init.body as string);
  }

  it("posts a wizard_complete event through trackAction", async () => {
    const fetchMock = stubFetch();
    trackWizardNav("wizard_complete", 10, 11, { bankSelected: "chase" });
    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalled());
    const body = lastBody(fetchMock);
    expect(body.actionType).toBe("wizard_complete");
    expect(body.metadata.toStep).toBe(11);
  });

  it("posts a wizard_save event through trackAction", async () => {
    const fetchMock = stubFetch();
    trackWizardSave(5, false);
    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalled());
    expect(lastBody(fetchMock).actionType).toBe("wizard_save");
  });

  it("posts a partner_click with step placement + campaign", async () => {
    const fetchMock = stubFetch();
    trackWizardPartnerClick({
      partnerId: 7,
      partnerName: "Mercury",
      category: "banking",
      step: 10,
    });
    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalled());
    const body = lastBody(fetchMock);
    expect(body.actionType).toBe("partner_click");
    expect(body.targetType).toBe("partner");
    expect(body.targetId).toBe("7");
    expect(body.placement).toBe("wizard_step_10");
    expect(body.campaign).toBe("banking");
    expect(body.metadata.partnerName).toBe("Mercury");
  });
});
