<script lang="ts" generics="Option extends number | string">
  /** A row of radio buttons. Options are usually numbers; `optionLabel` names any that aren't. `offOption` is the one
      that switches the setting off: it shows as an X, so it stays as small as the numbers, and its label is only read out. */
  let {title,description,options,value=$bindable(),optionLabel=String,isDisabled=()=>false,offOption}:{
    title:string;description:string;options:readonly Option[];value:Option;optionLabel?:(option:Option)=>string;
    isDisabled?:(option:Option)=>boolean;offOption?:Option
  }=$props();
  const id=$props.id();
</script>
<section class="number-setting" aria-labelledby={`${id}-title`}>
  <h2 id={`${id}-title`}>{title}</h2>
  <p id={`${id}-description`}>{description}</p>
  <div class="number-radio-options" role="radiogroup" aria-labelledby={`${id}-title`} aria-describedby={`${id}-description`}>
    {#each options as option}
      <label class="number-radio" class:selected={value===option}>
        <input type="radio" name={id} value={option} bind:group={value} disabled={isDisabled(option)}/>
        {#if option === offOption}
          <span class="visually-hidden">{optionLabel(option)}</span>
          <svg aria-hidden="true" class="number-radio-off" width="18" height="18" viewBox="0 0 24 24" fill="none"
            stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg>
        {:else}<span>{optionLabel(option)}</span>{/if}
      </label>
    {/each}
  </div>
</section>
